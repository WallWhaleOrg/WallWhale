import { spawn } from "node:child_process";
import { PassThrough } from "node:stream";
import { env } from "../utils/env.js";
import { decryptPassword } from "../utils/crypto.js";
import { getDepotDownloaderPath } from "../utils/depotDownloader.js";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import archiver from "archiver";
import type { FastifyInstance } from "fastify";
import fs from "node:fs/promises";
import { existsSync, createWriteStream } from "node:fs";
import * as difflib from "difflib";
import { AUDIT_ACTIONS } from "../utils/audit.js";

export type Job = {
  id: string;
  pubfileId: string;
  status: "queued" | "running" | "success" | "failed" | "canceled";
  accountName: string;
  saveRoot: string;
  startedAt?: number;
  finishedAt?: number;
  error?: string;
};

const jobs = new Map<string, Job>();
const logStreams = new Map<string, PassThrough>();
const processes = new Map<string, ReturnType<typeof spawn>>();
const keyActiveCounts = new Map<string, number>();

function extractId(input: string): string | null {
  const match = input.match(/\b\d{8,12}\b/);
  return match ? match[0] : null;
}

export async function createDownloadJob({
  urlOrId,
  accountName,
  saveRoot,
  apiKeyId,
  app,
}: {
  urlOrId: string;
  accountName: string;
  saveRoot?: string;
  apiKeyId: string;
  app: FastifyInstance;
}) {
  const id = extractId(urlOrId);
  if (!id) {
    throw new Error(`Invalid Workshop URL or ID format. Expected format: steam://url/CommunityFilePage/123456789 or just the numeric ID like 123456789`);
  }

  const saveBase = saveRoot ?? env.SAVE_ROOT;
  const target = path.join(saveBase, "projects", "myprojects", id);

  // Validate Steam account exists before creating job
  const steamAccount = await app.prisma.steamUser.findFirst({
    where: { name: accountName },
  });
  
  if (!steamAccount) {
    throw new Error(`Steam account '${accountName}' not found. Add it first using the admin panel or API.`);
  }

  // Check if DepotDownloader is available
  const depotPath = getDepotDownloaderPath();
  if (!existsSync(depotPath)) {
    throw new Error(`DepotDownloader not found at ${depotPath}. Run 'npm start build-depot' first.`);
  }

  const job: Job = {
    id: randomUUID(),
    pubfileId: id,
    status: "queued",
    accountName,
    saveRoot: saveBase,
  };
  jobs.set(job.id, job);
  const log = new PassThrough();
  logStreams.set(job.id, log);

  // Enhanced logging with user-friendly messages
  log.write(`🚀 Download job created for Workshop item ${id}\n`);
  log.write(`📁 Will be saved to: ${target}\n`);
  log.write(`👤 Using Steam account: ${accountName}\n`);
  log.write(`⚙️ Zipping: ${env.ENABLE_ZIPPING ? 'Enabled' : 'Disabled'}\n`);
  log.write(`🧹 Auto-cleanup: ${env.AUTO_CLEANUP_ENABLED ? 'Enabled' : 'Disabled'}\n\n`);

  // Log job creation
  app.log.info(
    {
      jobId: job.id,
      pubfileId: id,
      accountName,
      saveRoot: saveBase,
    },
    "Download job created and queued"
  );

  // Persist to DB
  const createdById = await reqUserId(app, apiKeyId);
  const download = await app.prisma.download.create({
    data: {
      id: job.id,
      pubfileId: id,
      status: "QUEUED",
      saveRoot: saveBase,
      accountName,
      createdById,
      apiKeyId,
    },
  });

  // Audit log - download job created
  await app.audit.log({
    action: AUDIT_ACTIONS.DOWNLOAD_STARTED,
    apiKeyId,
    details: {
      jobId: job.id,
      pubfileId: id,
      accountName,
      saveRoot: saveBase,
    },
  });

  queueMicrotask(() => runJob(app, job.id, id, accountName, target, apiKeyId));
  return job;
}

export async function getJobStatus(jobId: string) {
  return jobs.get(jobId);
}

export async function streamJobLogs(jobId: string, res: NodeJS.WritableStream) {
  const stream = logStreams.get(jobId);
  console.log(`Streaming logs for job ${jobId}`);
  res.write(`data: Job ${jobId} logs start\n\n`);

  if (!stream) {
    console.error(`No log stream found for job ${jobId}`);

    res.write("event: end\n");
    res.write("data: Job not found\n\n");
    res.end();
    return;
  }
  // If the log stream already ended, immediately notify and close
  if ((stream as any).readableEnded) {
    console.log(`Log stream for job ${jobId} already ended`);
    res.write("event: end\n");
    res.write("data: Job finished\n\n");
    res.end();
    return;
  }
  const onData = (chunk: Buffer) => {
    res.write(`data: ${chunk.toString().replace(/\n/g, "\ndata: ")}\n\n`);
  };
  stream.on("data", onData);
  const onEnd = () => {
    res.write("event: end\n");
    res.write("data: Job finished\n\n");
    res.end();
    stream.off("end", onEnd);
  };
  stream.once("end", onEnd);
  const onClose = () => {
    stream.off("data", onData);
    stream.off("end", onEnd);
  };
  (res as any).on("close", onClose);
}

export async function cancelJob(jobId: string) {
  const p = processes.get(jobId);
  if (p) {
    const job = jobs.get(jobId);
    const log = logStreams.get(jobId);

    if (os.platform() === "win32") {
      spawn("taskkill", ["/f", "/t", "/pid", String(p.pid)]);
    } else {
      p.kill("SIGTERM");
    }

    // Note: We don't have access to app.log here, but we can log to the job stream
    if (log) {
      log.write("Job cancellation requested by user\n");
    }
  }
}

function reqUserId(app: FastifyInstance, apiKeyId: string) {
  // Look up owner of api key
  return app.prisma.apiKey.findUnique({ where: { id: apiKeyId } }).then((k) => k?.ownerId || "");
}

async function runJob(
  app: FastifyInstance,
  jobId: string,
  pubfileId: string,
  accountName: string,
  targetDir: string,
  apiKeyId: string
) {
  const job = jobs.get(jobId)!;
  const log = logStreams.get(jobId)!;

  // Get Steam account from database instead of env
  const acct = await app.prisma.steamUser.findFirst({
    where: { name: accountName },
  });
  if (!acct) {
    job.status = "failed";
    job.error = `Steam account '${accountName}' not found. Please add it through the admin panel first.`;
    app.log.error({ jobId, accountName }, "Steam account not found in database");
    log.write(`❌ ERROR: Steam account '${accountName}' not found in database\n`);
    log.write(`💡 HINT: Add Steam accounts through the admin panel at /admin\n`);
    log.end();
    return;
  }
  app.log.info({ jobId, accountName }, "Steam account located in database");
  log.write(`✅ Steam account '${accountName}' found and verified\n`);
  // Decrypt password (stored passwords are AES-256-GCM encrypted)
  const password = decryptPassword(acct.encryptedPassword);

  // Validate target path
  const required = env.REQUIRE_SUBPATH.replace(/\\/g, path.sep);
  if (!targetDir.includes(required) && false) {
    job.status = "failed";
    job.error = `Invalid save location: must include ${env.REQUIRE_SUBPATH}`;
    log.write(job.error + "\n");
    log.end();
    return;
  }

  // Enforce per-key concurrency
  const keyInfo = await app.prisma.apiKey.findUnique({
    where: { id: apiKeyId },
  });
  const maxConc = (keyInfo as any)?.maxConcurrent ?? env.PER_KEY_CONCURRENCY;
  const current = keyActiveCounts.get(apiKeyId) ?? 0;
  if (current >= maxConc) {
    job.status = "failed";
    job.error = `Concurrency limit reached (${maxConc})`;
    log.write(job.error + "\n");
    log.end();
    return;
  }
  keyActiveCounts.set(apiKeyId, current + 1);
  job.status = "running";
  job.startedAt = Date.now();

  app.log.info(
    {
      jobId,
      pubfileId,
      accountName,
      concurrency: current + 1,
      maxConcurrency: maxConc,
    },
    "Download job started"
  );

  await app.prisma.download.update({
    where: { id: jobId },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  const exe = getDepotDownloaderPath();
  app.log.info({ jobId, executable: exe }, "Initializing DepotDownloader process");

  // check if executable exists
  if (!existsSync(exe)) {
    job.status = "failed";
    job.error = `DepotDownloader executable not found at ${exe}`;
    app.log.error({ jobId, executable: exe }, "DepotDownloader executable not found");
    log.write(`❌ ERROR: DepotDownloader executable not found at: ${exe}\n`);
    log.write(`💡 HINT: Run 'npm start build-depot' to build DepotDownloader\n`);
    log.end();
    return;
  }

  app.log.info({ jobId, executable: exe }, "DepotDownloader executable verified");
  log.write(`✅ DepotDownloader found at: ${exe}\n`);

  const args = [
    "-app",
    "431960",
    "-pubfile",
    pubfileId,
    "-verify-all",
    "-username",
    acct.username,
    "-password",
    password,
    "-dir",
    targetDir,
  ];

  app.log.info(
    {
      jobId,
      pubfileId,
      accountName: acct.username,
      targetDir,
      args: args.filter((arg) => arg !== password), // Don't log password
    },
    "Starting DepotDownloader process"
  );

  await ensureDir(targetDir);
  const child = spawn(exe, args, {
    windowsHide: true,
  });
  processes.set(jobId, child);

  log.write(`🚀 Starting download of Workshop item ${pubfileId}...\n`);
  log.write(`📂 Target directory: ${targetDir}\n\n`);

  child.stdout?.on("data", (d) => {
    const output = d.toString();
    // Add emoji indicators for common DepotDownloader messages
    let formattedOutput = output;
    if (output.includes("Logging in user")) {
      formattedOutput = `🔐 ${output}`;
    } else if (output.includes("Downloading depot")) {
      formattedOutput = `📥 ${output}`;
    } else if (output.includes("Download complete")) {
      formattedOutput = `✅ ${output}`;
    } else if (output.includes("Error") || output.includes("Failed")) {
      formattedOutput = `❌ ${output}`;
    }
    log.write(formattedOutput);
  });
  child.stderr?.on("data", (d) => {
    log.write(`⚠️  ${d}`);
  });

  let timer: NodeJS.Timeout | undefined;
  const maxRuntime = (keyInfo as any)?.maxRuntimeSeconds as number | undefined;
  if (maxRuntime) {
    app.log.info({ jobId, maxRuntimeSeconds: maxRuntime }, "Job timeout configured");
    timer = setTimeout(() => {
      app.log.warn(
        { jobId, maxRuntimeSeconds: maxRuntime },
        "Job exceeded maximum runtime, terminating"
      );
      log.write(`WARNING: Maximum runtime of ${maxRuntime}s exceeded, terminating process...\n`);
      if (os.platform() === "win32") {
        spawn("taskkill", ["/f", "/t", "/pid", String(child.pid)]);
      } else {
        child.kill("SIGTERM");
      }
    }, maxRuntime * 1000);
  }

  child.on("close", async (code) => {
    job.finishedAt = Date.now();
    if (timer) clearTimeout(timer);

    if (code === 0) {
      job.status = "success";
      app.log.info({ jobId, pubfileId, code }, "DepotDownloader process completed successfully");
      log.write(`\n🎉 Download completed successfully!\n`);
      log.write(`📂 Files saved to: ${targetDir}\n`);
      // delete the .DepotDownloader folder
      const depotDownloaderDir = path.join(targetDir, ".DepotDownloader");
      if (existsSync(depotDownloaderDir)) {
        await fs.rm(depotDownloaderDir, { recursive: true, force: true });
        app.log.info({ jobId, depotDownloaderDir }, "Removed .DepotDownloader folder");
        log.write(`Removed .DepotDownloader folder: ${depotDownloaderDir}\n`);
      } else {
        app.log.info({ jobId, depotDownloaderDir }, ".DepotDownloader folder not found");
        log.write(`.DepotDownloader folder not found: ${depotDownloaderDir}\n`);
      }
      // Zip the downloaded directory (feature flag)
      const zipPath = path.join(targetDir, "..", `${pubfileId}.zip`);
      if (env.ENABLE_ZIPPING) {
        log.write(`📦 Creating ZIP archive...\n`);
        await zipDirectory(targetDir, zipPath);
        log.write(`✅ ZIP archive created: ${zipPath}\n`);
      } else {
        log.write(`ℹ️  Zipping disabled - files will remain uncompressed\n`);
      }

      if (!env.ENABLE_ZIPPING || existsSync(zipPath)) {
        app.log.info({ jobId, zipPath }, "Archive processing completed");
        await app.prisma.download.update({
          where: { id: jobId },
          data: { status: "SUCCESS", finishedAt: new Date(), zipPath: env.ENABLE_ZIPPING ? zipPath : undefined },
        });

        // Audit log - download completed successfully
        await app.audit.log({
          action: AUDIT_ACTIONS.DOWNLOAD_COMPLETED,
          apiKeyId,
          details: {
            jobId,
            pubfileId,
            zipPath,
            duration: Date.now() - job.startedAt!,
          },
        });

        // Remove temporary folder and keep only the zip (only if auto-cleanup enabled)
        if (env.AUTO_CLEANUP_ENABLED) {
          await fs.rm(targetDir, { recursive: true, force: true });
          app.log.info({ jobId, targetDir }, "Temporary download folder cleaned up");
          log.write(`🧹 Cleaned up temporary files from: ${targetDir}\n`);
        } else {
          app.log.info({ jobId, targetDir }, "Auto-cleanup disabled; leaving temporary files in place");
          log.write(`ℹ️  Auto-cleanup disabled - temporary files preserved at: ${targetDir}\n`);
        }

        const duration = Math.round((Date.now() - job.startedAt!) / 1000);
        log.write(`\n🏁 Job completed in ${duration} seconds\n`);
        if (env.ENABLE_ZIPPING && existsSync(zipPath)) {
          const stats = await fs.stat(zipPath);
          const sizeMB = Math.round(stats.size / 1024 / 1024 * 100) / 100;
          log.write(`📊 Archive size: ${sizeMB} MB\n`);
        }
      } else {
        job.status = "failed";
        job.error = `Failed to create archive: ${zipPath}`;
        app.log.error({ jobId, zipPath }, "Failed to create download archive");
        log.write(`ERROR: Failed to create archive: ${zipPath}\n`);

        await app.prisma.download.update({
          where: { id: jobId },
          data: { status: "FAILED", finishedAt: new Date(), error: job.error },
        });

        // Audit log - download failed (archive creation)
        await app.audit.log({
          action: AUDIT_ACTIONS.DOWNLOAD_FAILED,
          apiKeyId,
          details: {
            jobId,
            pubfileId,
            error: job.error,
            reason: "archive_creation_failed",
          },
        });
      }
    } else {
      job.status = "failed";
      job.error = `DepotDownloader process failed with exit code ${code}`;
      app.log.error({ jobId, pubfileId, exitCode: code }, "DepotDownloader process failed");
      log.write(`\n❌ Download failed with exit code ${code}\n`);
      
      // Provide helpful error messages based on common exit codes
      if (code === 1) {
        log.write(`💡 HINT: This usually means invalid Steam credentials or Workshop item not found\n`);
      } else if (code === 2) {
        log.write(`💡 HINT: Network connection error - check your internet connection\n`);
      } else {
        log.write(`💡 HINT: Check the error messages above for more details\n`);
      }

      await app.prisma.download.update({
        where: { id: jobId },
        data: { status: "FAILED", finishedAt: new Date(), error: job.error },
      });

      // Audit log - download failed (process exit)
      await app.audit.log({
        action: AUDIT_ACTIONS.DOWNLOAD_FAILED,
        apiKeyId,
        details: {
          jobId,
          pubfileId,
          error: job.error,
          exitCode: code,
          reason: "process_failed",
        },
      });
    }
    log.end();
    processes.delete(jobId);
    keyActiveCounts.set(apiKeyId, (keyActiveCounts.get(apiKeyId) ?? 1) - 1);
  });
}

async function zipDirectory(sourceDir: string, outPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outPath);
    const archive = archiver("zip", { zlib: { level: 9 } });
    output.on("close", () => resolve());
    archive.on("error", (err: any) => reject(err));
    archive.pipe(output);
    archive.directory(sourceDir, false);
    archive.finalize();
  });
}

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}
