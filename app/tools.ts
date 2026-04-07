import type OpenAI from "openai";
import { readFileSync, writeFileSync } from "fs";
import { execSync } from "child_process";
import { platform } from "os";

// TOOLS ANOUNCEMENTS
export const tool_read = {
  type: "function" as const,
  function: {
    name: "Read",
    description: "Read and return the contents of a file",
    parameters: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description:
            "The path to the file to read. Use relative paths like './README.md' or 'README.md' without extra spaces",
        },
      },
      required: ["file_path"],
    },
  },
};
export const tool_write = {
  type: "function" as const,
  function: {
    name: "Write",
    description: "Write content to a file",
    parameters: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "The path of the file to write to",
        },
        content: {
          type: "string",
          description: "The content to write to the file",
        },
      },
      required: ["file_path", "content"],
    },
  },
};
export const tool_bash = {
  type: "function" as const,
  function: {
    name: "Bash",
    description:
      "Execute a shell command. Be careful with destructive operations like deleting files - verify the correct target filename before executing. Use 'ls -la' to see file details.",
    parameters: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The command to execute",
        },
      },
      required: ["command"],
    },
  },
};

// TOOLS ACTIONS
export const tool_read_action = (
  tool_call: OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
): string => {
  // get values for tool calling
  const function_arguments = JSON.parse((tool_call as any).function.arguments);

  // sanitize file path by removing spaces
  const file_path = (function_arguments.file_path as string).replace(/\s/g, "");

  // get result of tool call
  let file_content: string;
  try {
    file_content = readFileSync(file_path, "utf-8").trim();
  } catch (error) {
    console.error(
      `Read tool failed. Arguments: ${JSON.stringify(tool_call)}, Sanitized path: "${file_path}"`,
    );
    throw error;
  }

  return file_content;
};
export const tool_write_action = (
  tool_call: OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
): string => {
  // get values for tool calling
  const function_arguments = JSON.parse((tool_call as any).function.arguments);

  // sanitize file path by removing spaces
  const file_path = (function_arguments.file_path as string).replace(/\s/g, "");

  const content = function_arguments.content as string;

  // write file (creates if doesn't exist, overwrites if exists)
  writeFileSync(file_path, content, "utf-8");

  return `Successfully wrote to ${file_path}`;
};

export const tool_bash_action = (
  tool_call: OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
): string => {
  // get values for tool calling
  const function_arguments = JSON.parse((tool_call as any).function.arguments);

  // get command
  const command = function_arguments.command as string;

  // execute command on bash (use PowerShell on Windows, default on others)
  const shell = platform() === "win32" ? "powershell" : undefined;
  try {
    return execSync(command, { encoding: "utf-8", shell }).trim();
  } catch (error: any) {
    return (
      error.stderr?.toString() ||
      error.stdout?.toString() ||
      error.message ||
      "Command failed"
    );
  }
};
