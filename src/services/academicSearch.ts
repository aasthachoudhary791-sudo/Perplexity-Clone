import axios from "axios";


export async function searchAcademic(query: string) {

  console.log("OpenAlex query:", query);

  try {

    const response = await axios.get(
      "https://api.openalex.org/works",
      {
        params: {
          search: query,
          per_page: 10,
          filter: "type:article"
        },

        headers: {
          "User-Agent":
          "PerplexityClone/1.0 (mailto:your-email@example.com)"
        }
      }
    );


    const queryWords = query
      .toLowerCase()
      .split(" ")
      .filter(
        (word)=> word.length > 3
      );


    const papers = response.data.results
      .filter((paper:any)=>{

        const title =
          paper.display_name
          ?.toLowerCase() || "";


        // keep only relevant papers
        return queryWords.some(
          word =>
          title.includes(word)
        );

      })
      .slice(0,5);



    return papers.map((paper:any)=>({


      title:
      paper.display_name ||
      "No title",



      abstract:
      paper.abstract_inverted_index
      ?
      Object.entries(
        paper.abstract_inverted_index
      )
      .flatMap(
        ([word, positions]:any)=>

          positions.map(
            (pos:number)=>({
              word,
              pos
            })
          )

      )
      .sort(
        (a,b)=>a.pos-b.pos
      )
      .map(
        item=>item.word
      )
      .join(" ")

      :
      "Abstract not available.",



      url:
      paper.primary_location
      ?.landing_page_url
      ||
      paper.doi
      ||
      paper.id,



      authors:
      paper.authorships
      ?.map(
        (a:any)=>
        a.author.display_name
      )
      ||
      [],



      year:
      paper.publication_year ||
      "Unknown"



    }));


  }

  catch(err:any){

    console.error(
      "OpenAlex search failed:",
      err.message
    );


    return [];

  }

}