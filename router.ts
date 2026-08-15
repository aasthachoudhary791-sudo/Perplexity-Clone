import EventEmitter from "events";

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



type StreamAgent = (
message:string,
history:any[]
)=>EventEmitter;



type NormalAgent = (
input:{
message:string;
history:any[];
}
)=>Promise<any>;




// ============================
// STREAM AGENTS
// DO NOT CHANGE
// ============================


export const streamAgents:Record<string,StreamAgent> = {


academic:(message,history)=>{

return handleAcademicSearch(
message,
history,
llm,
embeddings
);

},



reddit:(message,history)=>{


return handleRedditSearch(
message,
history,
llm,
embeddings
);

},




web:(message,history)=>{


return handleWebSearch(
message,
history,
llm,
embeddings
);

},




youtube:(message,history)=>{


return handleYoutubeSearch(
message,
history,
llm,
embeddings
);

},




writing:(message,history)=>{


return handleWritingAssistant(
message,
history,
llm
);

}



};






// ============================
// NORMAL AGENTS
// ONLY FIXED PART
// ============================


export const normalAgents:Record<string,NormalAgent> = {



image:async({
message,
history
})=>{


const result =
await handleImageSearch(
message,
history,
llm
);



console.log(
"IMAGE RESULT",
result
);



return {


type:"images",


images:
result.images ??
result



};


},






video:async({
message,
history
})=>{


const result =
await handleVideoSearch(
message,
history,
llm
);



console.log(
"VIDEO RESULT",
result
);



return {


type:"videos",


videos:
result.videos ??
result



};


},






suggestions:async({
message
})=>{


const result =
await generateSuggestions(
message
);



console.log(
"SUGGESTION RESULT",
result
);



return {


type:"suggestions",


suggestions:
result.suggestions ??
result



};



}



};





// ============================
// AUTO SELECT
// DO NOT CHANGE
// ============================


export function selectAgent(
message:string
){


const text =
message.toLowerCase();



if(
text.includes("research") ||
text.includes("paper") ||
text.includes("study")
)
return "academic";



if(
text.includes("youtube") ||
text.includes("tutorial")
)
return "youtube";



if(
text.includes("image") ||
text.includes("photo") ||
text.includes("picture")
)
return "image";



if(
text.includes("video") ||
text.includes("movie")
)
return "video";



if(
text.includes("write") ||
text.includes("email") ||
text.includes("essay")
)
return "writing";



if(
text.includes("reddit") ||
text.includes("community")
)
return "reddit";



return "web";


}