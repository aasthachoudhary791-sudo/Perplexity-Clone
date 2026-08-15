import { llm } from "./src/lib/llm.js";
import { embeddings } from "./src/lib/embeddings.js";

import handleAcademicSearch from "./src/agents/academicSearchAgent.js";
import handleRedditSearch from "./src/agents/redditSearchAgent.js";
import handleWebSearch from "./src/agents/webSearchAgent.js";
import handleYoutubeSearch from "./src/agents/youtubeSearch.js";
import handleWritingAssistant from "./src/agents/writingAssistant.js";
import handleVideoSearch from "./src/agents/videoSearchAgent.js";
import handleImageSearch from "./src/agents/imageSearchAgent.js";

import { generateSuggestions } from "./src/agents/suggestionGeneratorAgent.js";


export const agents = {

academic: {
type:"stream",

handler:(message:any,history:any[]) =>
handleAcademicSearch(
message,
history,
llm,
embeddings
)

},


reddit:{
type:"stream",

handler:(message:any,history:any[]) =>
handleRedditSearch(
message,
history,
llm,
embeddings
)

},


web:{
type:"stream",

handler:(message:any,history:any[]) =>
handleWebSearch(
message,
history,
llm,
embeddings
)

},


youtube:{
type:"stream",

handler:(message:any,history:any[]) =>
handleYoutubeSearch(
message,
history,
llm,
embeddings
)

},



writing:{
type:"stream",

handler:(message:any,history:any[]) =>
handleWritingAssistant(
message,
history,
llm
)

},



image:{
type:"normal",

handler:(message:any,history:any[]) =>
handleImageSearch(
message,
history,
llm
)

},



video:{
type:"normal",

handler:(message:any,history:any[]) =>
handleVideoSearch(
message,
history,
llm
)

},



suggestions:{
type:"normal",

handler:(message:any) =>
generateSuggestions(message)

}

};


console.log(
"Loaded agents:",
Object.keys(agents)
);