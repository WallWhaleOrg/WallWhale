// types.ts
export interface Job {
  id: string;
  pubfileId: string;
  status: string;
  accountName: string;
  saveRoot: string;
  startedAt?: number;
  finishedAt?: number;
  error?: string;
}

export interface CreateJobRequest {
  urlOrId: string;
  accountName: string;
  saveRoot?: string;
}

export interface ApiError {
  message: string;
}

export interface ApiKeyConfig {
  apiKey: string;
  useHeader?: boolean; // If true, use x-api-key header instead of Bearer token
}

export interface SdkConfig {
  baseUrl: string;
  auth: ApiKeyConfig;
}

// sdk.ts
export class DownloadApiSdk {
  private baseUrl: string;
  private auth: ApiKeyConfig;

  constructor(config: SdkConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, ""); // Remove trailing slash
    this.auth = config.auth;
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (this.auth.useHeader) {
      headers["x-api-key"] = this.auth.apiKey;
    } else {
      headers["authorization"] = `Bearer ${this.auth.apiKey}`;
    }

    return headers;
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = (await response.json()) as ApiError;
        errorMessage = errorData.message || errorMessage;
      } catch {
        // If we can't parse JSON, use the status text
        errorMessage = response.statusText || errorMessage;
      }
      throw new Error(errorMessage);
    }

    // Handle 204 No Content responses
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  /**
   * Create a new download job
   */
  async createJob(request: CreateJobRequest): Promise<Job> {
    const response = await fetch(`${this.baseUrl}/`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(request),
    });

    return this.handleResponse<Job>(response);
  }

  /**
   * Get the status of a job
   */
  async getJobStatus(jobId: string): Promise<Job> {
    const response = await fetch(`${this.baseUrl}/${jobId}`, {
      method: "GET",
      headers: this.getHeaders(),
    });

    return this.handleResponse<Job>(response);
  }

  /**
   * Cancel a running job
   */
  async cancelJob(jobId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/${jobId}/cancel`, {
      method: "POST",
      headers: this.getHeaders(),
    });

    return this.handleResponse<void>(response);
  }

  /**
   * Download the job's zip file as a blob
   */
  async downloadJobZip(jobId: string): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/${jobId}/zip`, {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = (await response.json()) as ApiError;
        errorMessage = errorData.message || errorMessage;
      } catch {
        errorMessage = response.statusText || errorMessage;
      }
      throw new Error(errorMessage);
    }

    return response.blob();
  }

  /**
   * Get the download URL for a job's zip file (for direct browser downloads)
   */
  getJobZipUrl(jobId: string): string {
    const url = new URL(`${this.baseUrl}/${jobId}/zip`);

    if (this.auth.useHeader) {
      // For header-based auth, we can't use direct URLs easily
      // The consumer will need to handle this differently
      console.warn("Direct download URLs not supported with header-based authentication");
    }

    return url.toString();
  }

  /**
   * Stream job logs using Server-Sent Events
   * Note: This returns an EventSource that the consumer needs to handle
   */
  streamJobLogs(jobId: string): EventSource {
    const url = new URL(`${this.baseUrl}/${jobId}/logs`);

    // For EventSource, we need to handle auth differently
    // Most browsers don't support custom headers with EventSource
    if (!this.auth.useHeader) {
      // For Bearer token, we might need to pass it as a query parameter
      // This depends on your server implementation
      console.warn("EventSource with Bearer token may require server-side modifications");
    }

    const eventSource = new EventSource(url.toString());
    return eventSource;
  }

  /**
   * Poll job status until completion or error
   */
  async waitForJobCompletion(
    jobId: string,
    options: {
      pollInterval?: number; // milliseconds, default 2000
      timeout?: number; // milliseconds, default 300000 (5 minutes)
      onStatusUpdate?: (job: Job) => void;
    } = {}
  ): Promise<Job> {
    const { pollInterval = 2000, timeout = 300000, onStatusUpdate } = options;

    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const job = await this.getJobStatus(jobId);

      if (onStatusUpdate) {
        onStatusUpdate(job);
      }

      // Check if job is in a terminal state
      if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
        return job;
      }

      // Wait before next poll
      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error("Job polling timed out");
  }
}

// Extension-specific utilities
export class ExtensionDownloadUtils {
  private sdk: DownloadApiSdk;

  constructor(sdk: DownloadApiSdk) {
    this.sdk = sdk;
  }

  /**
   * Download and save a job's zip file using the browser's download API
   */
  async downloadAndSave(jobId: string, filename?: string): Promise<void> {
    try {
      const blob = await this.sdk.downloadJobZip(jobId);

      // Create download URL
      const url = URL.createObjectURL(blob);

      // Use browser extension downloads API if available (Chrome/Chromium or compatible)
      const chromeDownloads = (globalThis as any)?.chrome?.downloads;
      if (chromeDownloads && typeof chromeDownloads.download === "function") {
        await new Promise<void>((resolve, reject) => {
          chromeDownloads.download(
            {
              url,
              filename: filename || `download-${jobId}.zip`,
            },
            () => {
              const runtimeLastError = (globalThis as any)?.chrome?.runtime?.lastError;
              if (runtimeLastError) {
                reject(new Error(runtimeLastError.message));
              } else {
                resolve();
              }
            }
          );
        });
      } else {
        // Fallback to regular download for web contexts
        const a = document.createElement("a");
        a.href = url;
        a.download = filename || `download-${jobId}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }

      // Clean up
      URL.revokeObjectURL(url);
    } catch (error) {
      throw new Error(`Failed to download job ${jobId}: ${error}`);
    }
  }

  /**
   * Create job and wait for completion, then download
   */
  async createAndDownload(
    request: CreateJobRequest,
    options: {
      filename?: string;
      pollInterval?: number;
      timeout?: number;
      onStatusUpdate?: (job: Job) => void;
    } = {}
  ): Promise<Job> {
    // Create the job
    const job = await this.sdk.createJob(request);

    // Wait for completion
    const completedJob = await this.sdk.waitForJobCompletion(job.id, options);

    if (completedJob.status === "completed") {
      // Download the result
      await this.downloadAndSave(job.id, options.filename);
    } else if (completedJob.status === "failed") {
      throw new Error(`Job failed: ${completedJob.error || "Unknown error"}`);
    }

    return completedJob;
  }
}

// Usage example and factory functions
export function createSdk(config: SdkConfig): DownloadApiSdk {
  return new DownloadApiSdk(config);
}

export function createExtensionUtils(sdk: DownloadApiSdk): ExtensionDownloadUtils {
  return new ExtensionDownloadUtils(sdk);
}

// Example usage:
/*
// Initialize the SDK
const sdk = createSdk({
  baseUrl: 'https://api.example.com/downloads',
  auth: {
    apiKey: 'your-api-key-here',
    useHeader: false // Use Bearer token in Authorization header
  }
});

// Create extension utilities
const utils = createExtensionUtils(sdk);

// Example: Create and download a job
try {
  const job = await utils.createAndDownload({
    urlOrId: 'steam://workshop/123456789',
    accountName: 'mysteamaccount',
    saveRoot: '/projects/myproject'
  }, {
    filename: 'my-workshop-item.zip',
    onStatusUpdate: (job) => console.log(`Status: ${job.status}`)
  });
  
  console.log('Download completed!', job);
} catch (error) {
  console.error('Download failed:', error);
}

// Example: Manual job management
async function manualExample() {
  try {
    // Create job
    const job = await sdk.createJob({
      urlOrId: 'https://steamcommunity.com/sharedfiles/filedetails/?id=123456789',
      accountName: 'myaccount'
    });
    
    console.log('Job created:', job.id);
    
    // Poll for status
    const completedJob = await sdk.waitForJobCompletion(job.id, {
      onStatusUpdate: (job) => console.log(`Current status: ${job.status}`)
    });
    
    if (completedJob.status === 'completed') {
      // Download the zip
      await utils.downloadAndSave(job.id);
      console.log('Download saved!');
    }
  } catch (error) {
    console.error('Error:', error);
  }
}
*/
