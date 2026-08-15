import {
  RunnableSequence,
} from "@langchain/core/runnables";

import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";

import {
  StringOutputParser,
} from "@langchain/core/output_parsers";

import {
  BaseMessage,
} from "@langchain/core/messages";

import type {
  BaseChatModel
} from "@langchain/core/language_models/chat_models";

import EventEmitter from "events";

import handleStream from "../utils/handleStream.js";




const writingAssistantPrompt = `

You are Perplexity, an expert writing assistant.

You help users create high-quality written content.

Your tasks include:

- Writing articles
- Improving text
- Creating emails
- Writing reports
- Creating social media posts
- Editing grammar
- Rewriting content

Rules:

- Understand the user's intent first.
- Produce only the requested content.
- Do not explain your writing process.
- Do not mention AI.
- Use professional language when appropriate.
- Match the requested tone.
- Keep formatting clean.
- Use Markdown headings when useful.

If the user asks to rewrite:

Provide only the improved version.

If the user asks for ideas:

Provide structured suggestions.

If the user asks for a document:

Use:

## Title

Content


User request:

{query}
`;


const createWritingAssistantChain = (
llm:BaseChatModel
)=>{


return RunnableSequence.from([


ChatPromptTemplate.fromMessages([


[
"system",
writingAssistantPrompt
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



])

.withConfig({

runName:
"FinalResponseGenerator"

});


};






const handleWritingAssistant = (

message:string,

history:BaseMessage[],

llm:BaseChatModel

)=>{


const emitter =
new EventEmitter();



try{


const chain =
createWritingAssistantChain(llm);



const stream =
chain.streamEvents(

{

chat_history:
history,


query:
message


},


{
version:"v1"
}

);



handleStream(
stream,
emitter,

);



}

catch(error){


console.error(error);


emitter.emit(

"error",

JSON.stringify({

data:
"An error has occurred please try again later"

})

);


}



return emitter;

};



export default handleWritingAssistant;