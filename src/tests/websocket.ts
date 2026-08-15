import WebSocket from "ws";


const tests = [
  {
    focus: "academic",
    message: "latest research on transformers"
  },

  {
    focus: "web",
    message: "latest AI news"
  },

  {
    focus: "reddit",
    message: "best AI tools recommendations Reddit"
  },

  {
    focus: "youtube",
    message: "LangChain tutorials"
  },

  {
    focus: "writing",
    message: "Write an email asking for leave"
  },

  {
    focus: "image",
    message: "dog pictures"
  },

  {
    focus: "video",
    message: "React tutorial videos"
  },

  {
    focus: "suggestions",
    message: "Generate follow up questions"
  }
];



const runTest = (
  test:any
)=>{

return new Promise<void>((resolve)=>{


const ws = new WebSocket(
  "ws://localhost:3000"
);



let completed = false;



const finish = ()=>{

if(!completed){

completed=true;

ws.close();

resolve();

}

};



// timeout after 30 seconds

const timeout = setTimeout(()=>{

console.log(
`\n⏱ Timeout: ${test.focus}`
);

finish();


},30000);



ws.on(
"open",
()=>{


console.log(
`\n🚀 Testing: ${test.focus}`
);



ws.send(
JSON.stringify({

focus:test.focus,

message:test.message,

history:[]

})
);



});





ws.on(
"message",
(data)=>{


const raw =
data.toString();



console.log(
"📩",
raw
);



try{


const response =
JSON.parse(raw);



if(
response.type==="end" ||
response.type==="result" ||
response.type==="done"
){


console.log(
`✅ Completed: ${test.focus}`
);


clearTimeout(timeout);


finish();


}



}
catch(error){


console.log(
"Non JSON response:",
raw
);


}



});





ws.on(
"error",
(error)=>{


console.log(
`❌ WebSocket error (${test.focus}):`,
error.message
);



clearTimeout(timeout);


finish();


});





ws.on(
"close",
()=>{


clearTimeout(timeout);


if(!completed){

resolve();

}


});


});


};





const main = async()=>{


console.log(
"=============================="
);

console.log(
" WebSocket Agent Testing"
);

console.log(
"=============================="
);



for(
const test of tests
){

await runTest(test);

}



console.log(
"\n✅ All WebSocket tests completed"
);


};



main();