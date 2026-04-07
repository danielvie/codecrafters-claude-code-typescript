import OpenAI from "openai";
import { readFileSync, writeFileSync } from "fs";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const tool_read = {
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

  const tool_write = {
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

  const isLocal = process.env.is_local === "true";
  const model_name = isLocal
    ? "moonshotai/kimi-k2.5"
    : "anthropic/claude-haiku-4.5";

  // Initialize messages array
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt },
  ];

  const tool_read_fun = (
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

  const tool_write_fun = (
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

  // START OF THE LOOP
  const MAX_CALLS = 4;
  for (let ncall = 0; ncall < MAX_CALLS; ++ncall) {
    // call api
    const response = await client.chat.completions.create({
      model: model_name,
      messages: messages,
      tools: [tool_read, tool_write],
    });

    // append reponse message to messages
    messages.push(response.choices[0].message);

    // check if there is a choi
    if (!response.choices || response.choices.length === 0) {
      throw new Error("no choices in response");
    }

    // Check if the model made a tool call
    const tool_calls = response.choices[0].message.tool_calls;
    if (!tool_calls || tool_calls.length === 0) {
      // No tool call - print the direct response
      console.log(response.choices[0].message.content);
      return;
    }

    // call tools
    tool_calls.forEach((tool_call) => {
      // console.log("------------ tool call -------------");
      // console.log(tool_call);
      // console.log("------------------------------------");

      let tool_result = "";
      switch ((tool_call as any).function.name) {
        case "Read":
          tool_result = tool_read_fun(tool_call);
          break;
        case "Write":
          tool_result = tool_write_fun(tool_call);
          break;
      }

      // append result to messages
      messages.push({
        role: "tool",
        tool_call_id: tool_call.id,
        content: tool_result,
      });
    });

    // Loop back to call API again with tool results
  }
}

main();
