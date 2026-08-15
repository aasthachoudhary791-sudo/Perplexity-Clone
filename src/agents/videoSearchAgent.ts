import {
  RunnableSequence,
  RunnableMap,
  RunnableLambda,
} from "@langchain/core/runnables";

import {
  PromptTemplate,
} from "@langchain/core/prompts";

import {
  StringOutputParser,
} from "@langchain/core/output_parsers";

import {
  BaseMessage
} from "@langchain/core/messages";

import type {
  BaseChatModel
} from "@langchain/core/language_models/chat_models";

import formatChatHistoryAsString from "../utils/formatHistory.js";
import { searchSearxng } from "../lib/searxng.js";



const videoSearchChainPrompt = `

You will be given a conversation and a follow up question.

Rewrite the follow-up question into a standalone query
for searching videos.

Examples:

Follow up:
Show me React tutorials

Standalone:
React tutorial videos


Follow up:
Explain machine learning

Standalone:
Machine learning explanation videos


Conversation:
{chat_history}


Question:
{query}


Standalone query:

`;



const strParser =
new StringOutputParser();



type VideoSearchInput = {

chat_history:BaseMessage[];

query:string;

};





const createVideoSearchChain = (
llm:BaseChatModel
)=>{


return RunnableSequence.from([



RunnableMap.from({

chat_history:
(input:VideoSearchInput)=>
formatChatHistoryAsString(
input.chat_history
),


query:
(input:VideoSearchInput)=>
input.query


}),




PromptTemplate.fromTemplate(
videoSearchChainPrompt
),



llm,


strParser,


RunnableLambda.from(async (input: string) => {
  console.log("Search query:", input);

  const res = await searchSearxng(input, {
    language: "en",
    engines: ["youtube", "instagram"],
  });

  console.log(
  "SEARXNG TYPE:",
  typeof res,
  Array.isArray(res)
);

console.dir(res, {
  depth:null
});
  console.dir(res, { depth: null });

  const videos = (res ?? [])
.filter((r:any)=>r.url && r.title)
.map((r:any)=>({

title:
r.title,

url:
r.url,

img_src:
r.thumbnail_src ||
r.thumbnail ||
r.img_src ||
"",

description:
r.content ||
r.description ||
"",

iframe_src:
r.iframe_src || ""

}));

  console.log("Returning videos:", videos.length);
  console.dir(videos, { depth: null });

  return {
    videos: videos.slice(0, 10)
  };
})

]); // closes RunnableSequence.from()

}; // closes createVideoSearchChain()



const handleVideoSearch = async (
  message: string,
  history: BaseMessage[],
  llm: BaseChatModel
) => {


  const chain =
  createVideoSearchChain(llm);



  const result = await chain.invoke({
  query: message,
  chat_history: history,
});

return result;


};

export default handleVideoSearch;