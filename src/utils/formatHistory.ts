import { BaseMessage } from "@langchain/core/messages";

export function formatChatHistoryAsString(messages:any[]) {

  return messages
    .map((message)=> {

      if(message.role === "user"){
        return `Human: ${message.content}`;
      }

      if(message.role === "assistant"){
        return `Assistant: ${message.content}`;
      }

      return `${message.content}`;

    })
    .join("\n");
};

export default formatChatHistoryAsString;