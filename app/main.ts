import OpenAI from "openai";
import { readFileSync } from "fs";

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
            description: "The path to the file to read",
          },
        },
        required: ["file_path"],
      },
    },
  };

  const isLocal = process.env.is_local === "true";
  const model_name = isLocal
    ? "moonshotai/kimi-k2.5"
    : "anthropic/claude-haiku-4.5";

  const response = await client.chat.completions.create({
    model: model_name,
    messages: [{ role: "user", content: prompt }],
    tools: [tool_read],
  });

  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  // console.log("----------------------------------------")
  // console.log("response: ", response)
  // console.log("----------------------------------------")
  // console.log("response.choices.message: ", response.choices[0].message)
  // console.log("----------------------------------------")
  // console.log("response.choices.message.toolcalls.function: ", response.choices[0].message.tool_calls[0].function)
  // console.log("----------------------------------------")

  function header(label: string, width: number): string {
    const labelWithSpaces = label.length > 0 ? ` ${label} ` : "==";
    const padding = width - labelWithSpaces.length;
    const left = Math.floor(padding / 2);
    const right = Math.ceil(padding / 2);
    return "=".repeat(left) + labelWithSpaces + "=".repeat(right);
  }

  const print = (label: any, value: any) => {
    console.log("");
    console.log(header(label, 30));
    console.log(value);
    console.log(header("", 30));
  };

  // Check if the model made a tool call
  const tool_calls = response.choices[0].message.tool_calls;
  if (!tool_calls || tool_calls.length === 0) {
    // No tool call - print the direct response
    console.log(response.choices[0].message.content);
    return;
  }

  const tool_call = tool_calls[0];
  const function_arguments = JSON.parse(tool_call.function.arguments);
  const file_content = readFileSync(
    function_arguments.file_path,
    "utf-8",
  ).trim();

  // Send tool result back to model
  const final_response = await client.chat.completions.create({
    model: model_name,
    messages: [
      { role: "user", content: prompt },
      response.choices[0].message,
      {
        role: "tool",
        tool_call_id: tool_call.id,
        content: file_content,
      },
    ],
    tools: [tool_read],
  });

  if (!final_response.choices || final_response.choices.length === 0) {
    throw new Error("no choices in final response");
  }

  console.log(final_response.choices[0].message.content);
}

main();
