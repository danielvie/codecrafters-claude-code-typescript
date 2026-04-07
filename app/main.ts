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

  // Initialize messages array
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt },
  ];

  // START OF THE LOOP
  
  // messages = [{ role: "user", content: prompt }]
  
  // loop:
  //     response = call_api(messages)
  //     append response message to messages
  // 
  //     if response has no tool_calls:
  //         print response.content
  //         exit
  // 
  //     for each tool_call in response.tool_calls:
  //         result = execute_tool(tool_call)
  //         append {
  //             role: "tool",
  //             tool_call_id: tool_call.id,
  //             content: result
  //         } to messages
  
  while (true) {
    // call api
    const response = await client.chat.completions.create({
      model: model_name,
      messages: messages,
      tools: [tool_read],
    });
  
    // append reponse message to messages
    messages.push(response.choices[0].message)
    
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
    tool_calls.forEach(tc => {
      // get values for tool calling
      const function_arguments = JSON.parse((tc as any).function.arguments);
      
      // console.log("-------- function ---------")
      // console.log(function_arguments)
      // console.log("---------------------------")
      
      // get result of tool call
      const file_content = readFileSync(
        function_arguments.file_path,
        "utf-8",
      ).trim();
      
      // append result to messages
      messages.push(
          {
            role: "tool",
            tool_call_id: tc.id,
            content: file_content,
          }
        )  
    })
  
    // Send tool result back to model
    const final_response = await client.chat.completions.create({
      model: model_name,
      messages: messages,
      tools: [tool_read],
    });
  
    if (!final_response.choices || final_response.choices.length === 0) {
      throw new Error("no choices in final response");
    }
  
    console.log(final_response.choices[0].message.content);
  }
}

main();
