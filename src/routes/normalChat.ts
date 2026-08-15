import { Router } from "express";
import { normalAgents } from "../router.js";

const router = Router();


router.post("/", async (req, res) => {

    try {

        const {
            message,
            focus,
            history = []
        } = req.body;


        console.log("=================");
        console.log("NORMAL REQUEST");
        console.log({
            message,
            focus
        });
        console.log("=================");



        if(!message){
            return res.status(400).json({
                error:"Message required"
            });
        }



        const agent = normalAgents[focus];


        if(!agent){

            return res.status(400).json({
                error:`No normal agent for ${focus}`
            });

        }



        const result = await agent({
            message,
            history
        });



        console.log("NORMAL RESULT");
        console.log(result);



        /*
          Keep response format stable
        */


        if(focus==="image"){

            return res.json({

                type:"images",

                images:
                result.images ??
                result.data?.images ??
                []

            });

        }



        if(focus==="video"){

            return res.json({

                type:"videos",

                videos:
                result.videos ??
                result.data?.videos ??
                []

            });

        }



        if(focus==="suggestions"){

            return res.json({

                type:"suggestions",

                suggestions:
                result.suggestions ??
                result.data ??
                []

            });

        }



        return res.json(result);



    }

    catch(error:any){

        console.error(
            "NORMAL CHAT ERROR",
            error
        );


        res.status(500).json({

            error:
            error.message ??
            "Normal agent failed"

        });

    }

});


export default router;