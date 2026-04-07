import type OpenAI from "openai";
import { readFileSync, writeFileSync } from "fs";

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
      required: ["file_path", "content"],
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
    },
  },
};


// TOOLS ACTIONS
export const tool_read_action = (
  tool_call: OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
): string => {
  // get values for tool calling
  const function_arguments = JSON.parse(
    (tool_call as any).function.arguments,
  );

  // sanitize file path by removing spaces
  const file_path = (function_arguments.file_path as string).replace(
    /\s/g,
    "",
  );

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
    const function_arguments = JSON.parse(
      (tool_call as any).function.arguments,
    );

    // sanitize file path by removing spaces
    const file_path = (function_arguments.file_path as string).replace(
      /\s/g,
      "",
    );

    const content = function_arguments.content as string;

    // write file (creates if doesn't exist, overwrites if exists)
    writeFileSync(file_path, content, "utf-8");

    return `Successfully wrote to ${file_path}`;
  };