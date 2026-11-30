import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  AmplifyClient,
  ListAppsCommand,
  GetAppCommand,
  CreateAppCommand,
  CreateBranchCommand,
  StartJobCommand,
  GetJobCommand,
  UpdateAppCommand,
} from "@aws-sdk/client-amplify";
import { STSClient, GetCallerIdentityCommand } from "@aws-sdk/client-sts";

const region = process.env.AWS_REGION || "ap-southeast-2";
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
};

const amplifyClient = new AmplifyClient({ region, credentials });
const stsClient = new STSClient({ region, credentials });

const server = new McpServer({
  name: "reportsaathi-aws-mcp",
  version: "1.0.0",
});

// Tool 1: STS Caller Identity
server.tool("sts_get_identity", {}, async () => {
  try {
    const res = await stsClient.send(new GetCallerIdentityCommand({}));
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            { arn: res.Arn, account: res.Account, userId: res.UserId, region },
            null,
            2
          ),
        },
      ],
    };
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error getting identity: ${err.message}` }],
      isError: true,
    };
  }
});

// Tool 2: List Amplify Apps
server.tool("amplify_list_apps", {}, async () => {
  try {
    const res = await amplifyClient.send(new ListAppsCommand({}));
    const apps = (res.apps || []).map((a) => ({
      appId: a.appId,
      name: a.name,
      repository: a.repository,
      defaultDomain: a.defaultDomain,
      createTime: a.createTime,
      updateTime: a.updateTime,
    }));
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: apps.length, apps }, null, 2),
        },
      ],
    };
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error listing apps: ${err.message}` }],
      isError: true,
    };
  }
});

// Tool 3: Get Amplify App
server.tool(
  "amplify_get_app",
  { appId: z.string().describe("The Amplify application ID") },
  async ({ appId }) => {
    try {
      const res = await amplifyClient.send(new GetAppCommand({ appId }));
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(res.app, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error getting app ${appId}: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// Tool 4: Create Amplify App
server.tool(
  "amplify_create_app",
  {
    name: z.string().describe("Name of the Amplify application"),
    repository: z
      .string()
      .describe("Git repository URL, e.g. https://github.com/aosctechnologies/ReportSaathi"),
    oauthToken: z
      .string()
      .optional()
      .describe("GitHub Personal Access Token for repo access"),
    environmentVariables: z
      .record(z.string())
      .optional()
      .describe("Key-value pairs of environment variables"),
  },
  async ({ name, repository, oauthToken, environmentVariables }) => {
    try {
      const command = new CreateAppCommand({
        name,
        repository,
        oauthToken,
        platform: "WEB_COMPUTE", // Next.js SSR
        environmentVariables: environmentVariables || {},
      });
      const res = await amplifyClient.send(command);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                appId: res.app?.appId,
                name: res.app?.name,
                defaultDomain: res.app?.defaultDomain,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error creating app: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// Tool 5: Create or Connect Branch
server.tool(
  "amplify_create_branch",
  {
    appId: z.string().describe("Amplify App ID"),
    branchName: z.string().default("main").describe("Branch name to connect"),
    framework: z.string().default("Next.js - SSR").describe("Framework name"),
  },
  async ({ appId, branchName, framework }) => {
    try {
      const command = new CreateBranchCommand({
        appId,
        branchName,
        framework,
        enableAutoBuild: true,
        stage: "PRODUCTION",
      });
      const res = await amplifyClient.send(command);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                branchArn: res.branch?.branchArn,
                branchName: res.branch?.branchName,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error creating branch: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// Tool 6: Start Deployment Job
server.tool(
  "amplify_start_job",
  {
    appId: z.string().describe("Amplify App ID"),
    branchName: z.string().default("main").describe("Branch name"),
    jobType: z.enum(["RELEASE", "RETRY"]).default("RELEASE"),
  },
  async ({ appId, branchName, jobType }) => {
    try {
      const command = new StartJobCommand({
        appId,
        branchName,
        jobType,
      });
      const res = await amplifyClient.send(command);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                jobId: res.jobSummary?.jobId,
                status: res.jobSummary?.status,
                startTime: res.jobSummary?.startTime,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error starting deployment: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// Tool 7: Get Job Status
server.tool(
  "amplify_get_job",
  {
    appId: z.string().describe("Amplify App ID"),
    branchName: z.string().default("main").describe("Branch name"),
    jobId: z.string().describe("Job ID returned from start_job"),
  },
  async ({ appId, branchName, jobId }) => {
    try {
      const command = new GetJobCommand({
        appId,
        branchName,
        jobId,
      });
      const res = await amplifyClient.send(command);
      const summary = res.job?.summary;
      const steps = (res.job?.steps || []).map((s) => ({
        stepName: s.stepName,
        status: s.status,
        startTime: s.startTime,
        endTime: s.endTime,
      }));
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                jobId: summary?.jobId,
                status: summary?.status,
                steps,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error getting job: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// Tool 8: Update Environment Variables
server.tool(
  "amplify_update_app",
  {
    appId: z.string().describe("Amplify App ID"),
    environmentVariables: z
      .record(z.string())
      .describe("Updated environment variables map"),
  },
  async ({ appId, environmentVariables }) => {
    try {
      const command = new UpdateAppCommand({
        appId,
        environmentVariables,
      });
      const res = await amplifyClient.send(command);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                appId: res.app?.appId,
                environmentVariables: res.app?.environmentVariables,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `Error updating app: ${err.message}` }],
        isError: true,
      };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error in MCP server:", err);
  process.exit(1);
});
