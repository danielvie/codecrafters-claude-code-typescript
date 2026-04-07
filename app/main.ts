import OpenAI from "openai";
import { tool_bash, tool_bash_action, tool_read, tool_read_action, tool_write, tool_write_action } from "./tools";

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

  const isLocal = process.env.is_local === "true";
  const model_name = isLocal
    ? "moonshotai/kimi-k2.5"
    : "anthropic/claude-haiku-4.5";

  // Initialize messages array
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt },
  ];

  // START OF THE LOOP
  const MAX_CALLS = 8;
  for (let ncall = 0; ncall < MAX_CALLS; ++ncall) {
    // call api
    const response = await client.chat.completions.create({
      model: model_name,
      messages: messages,
      tools: [tool_read, tool_write, tool_bash],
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
          tool_result = tool_read_action(tool_call);
          break;
        case "Write":
          tool_result = tool_write_action(tool_call);
          break;
        case "Bash":
          tool_result = tool_bash_action(tool_call);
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
