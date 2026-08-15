import { ChatGroq } from "@langchain/groq";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { PromptTemplate } from "@langchain/core/prompts";


const llm = new ChatGroq({

apiKey: process.env.GROQ_API_KEY,

model:
"llama-3.3-70b-versatile",

temperature:0.7,

});


const suggestionsPrompt = `
You are Perplexity, a suggestion generation assistant.

Your task:
Generate useful ideas, recommendations, and next steps based on the user's request.

Rules:

- Give practical suggestions.
- Avoid generic advice.
- Consider user's intent.
- Provide multiple options.
- Keep suggestions short.
- Do not explain unnecessary details.
- Do not repeat suggestions.
- Use bullet points.

Format:

## Suggestions

- Suggestion 1
- Suggestion 2
- Suggestion 3

## Recommended Next Steps

- Step 1
- Step 2
- Step 3


User request:

{query}
`;


export async function generateSuggestions(
  query:string
){

const prompt =
  PromptTemplate.fromTemplate(
    suggestionsPrompt
  );


const chain =
  prompt
  .pipe(llm)
  .pipe(new StringOutputParser());

const response =
await chain.invoke({
query
});


console.log(
"RAW SUGGESTION RESPONSE:",
response
);



try {


const suggestions =
JSON.parse(response);


return {

suggestions:
Array.isArray(suggestions)
?
suggestions.slice(0,5)
:
[]

};


}
catch(err){


console.error(
"Suggestion JSON parse error",
err
);


return {

suggestions:
response
.split("\n")
.filter(
(x)=>x.trim()
)
.slice(0,5)

};


}


}