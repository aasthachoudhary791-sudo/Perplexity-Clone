import {
  AIMessage,
  BaseMessage,
  HumanMessage,
} from "@langchain/core/messages";

const chatHistory: BaseMessage[] = [];

export const getHistory = (): BaseMessage[] => {
  return [...chatHistory];
};

export const addHumanMessage = (message: string) => {
  chatHistory.push(new HumanMessage(message));
};

export const addAIMessage = (message: string) => {
  chatHistory.push(new AIMessage(message));
};

export const clearHistory = () => {
  chatHistory.length = 0;
};