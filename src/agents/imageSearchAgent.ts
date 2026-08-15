import { ChatGroq } from "@langchain/groq";
import { BaseMessage } from "@langchain/core/messages";
import {
  RunnableSequence,
  RunnableMap,
  RunnableLambda,
} from "@langchain/core/runnables";

import {
  PromptTemplate,
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";

import { StringOutputParser } from "@langchain/core/output_parsers";

import { Document } from "@langchain/core/documents";

import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

import formatChatHistoryAsString from "../utils/formatHistory.js";
import { searchSearxng } from "../lib/searxng.js";

import EventEmitter from "events";


const imageSearchPrompt = `
You are given a conversation and a user query.

Rewrite the query into a standalone image search query.

Conversation:
{chat_history}

Query:
{query}

Standalone query:
`;


const imageResponsePrompt = `
You are an AI image search assistant.

Answer the user's request using the image search results.

Return useful image information.

<context>
{context}
</context>

User query:
{query}
`;



type ImageSearchInput = {
    chat_history: BaseMessage[];
    query:string;
};



const createImageRetriever = (
    llm: BaseChatModel
)=>{

return RunnableSequence.from([

PromptTemplate.fromTemplate(imageSearchPrompt),

llm,

new StringOutputParser(),


RunnableLambda.from(async (input:string) => {


const result = await searchSearxng(input,{
    language:"en",
    engines:[
        "google images",
        "bing images"
    ]
});


const documents = result.map(
(item: any)=> new Document({

pageContent:item.content,

metadata:{
    title:item.title,
    url:item.url,
    image:item.img_src
}

})
);


return documents;


})


]);

};




const createImageSearchChain=(llm:BaseChatModel)=>{


const retriever=createImageRetriever(llm);



return RunnableSequence.from([


RunnableMap.from({

query:(input:ImageSearchInput)=>input.query,


chat_history:(input:ImageSearchInput)=>
input.chat_history,



context:RunnableSequence.from([

(input)=>({
    query:input.query,
    chat_history:
    formatChatHistoryAsString(input.chat_history)
}),


retriever,


(docs:Document[])=>
docs.map(
(doc,index)=>
`${index+1}. ${doc.pageContent}
Image:${doc.metadata.image}
URL:${doc.metadata.url}`
).join("\n")


])


}),



ChatPromptTemplate.fromMessages([

[
"system",
imageResponsePrompt
],

new MessagesPlaceholder(
"chat_history"
),

[
"user",
"{query}"
]


]),



llm,


new StringOutputParser()


]);

};

function extractImageFromUrl(url:string){

return url.match(/\.(jpeg|jpg|png|webp|gif)$/i)
? url
: null;

}

const handleImageSearch = async (
  message: string,
  history: BaseMessage[],
  llm: BaseChatModel
) => {

  const query = message;

  const result = await searchSearxng(query, {
    language: "en",
    engines: [
      "google images",
      "bing images"
    ]
  });

const images = result
.filter((r:any)=>r.url)
.map((r:any)=>({

title:
r.title ||
"Image",

url:
r.url,

img_src:
r.thumbnail_src ||
r.thumbnail ||
extractImageFromUrl(r.url),

description:
r.content || ""

}));

console.log("Images being returned:");
console.dir(images, { depth: null });

return {
  images: images.slice(0,10)
};
}

export default handleImageSearch;