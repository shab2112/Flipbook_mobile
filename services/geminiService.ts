
import { GoogleGenAI, Type } from "@google/genai";
import { BookletMetadata, PortraitSlide } from "../types";

// Initialize the GoogleGenAI client strictly using process.env.API_KEY as per guidelines.
const apiKey = process.env.API_KEY;
const ai = new GoogleGenAI({ apiKey });

function assertApiKey(): void {
  if (!apiKey) {
    throw new Error(
      "Missing Gemini API key. Set GEMINI_API_KEY in .env.local before uploading a file."
    );
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function parseBookletResponse(rawText: string | undefined): BookletMetadata {
  const text = rawText?.trim();
  if (!text) {
    throw new Error("The AI returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`The AI returned malformed JSON: ${getErrorMessage(error)}`);
  }

  const result = parsed as Partial<BookletMetadata>;
  if (!result || !Array.isArray(result.recreatedSlides) || result.recreatedSlides.length === 0) {
    throw new Error("The AI response did not contain any slides.");
  }

  return result as BookletMetadata;
}

const BRANDING_SLIDE_TITLE = "Lockwood and Carter";
const BRANDING_SLIDE_CONTENT = [
  "Professional Consultation & Services",
  "Phone: +971 56 4144401",
  "Email: info@lockwoodandcarter.com",
  "Website: www.lockwoodandcarter.com"
];
const BRANDING_SLIDE_INSIGHT = "Contact us today to discuss your strategic requirements and professional needs.";

function getBrandingSlide(prevSlide: PortraitSlide | undefined, slideNum: number): PortraitSlide {
  return {
    slideNumber: slideNum,
    title: BRANDING_SLIDE_TITLE,
    content: BRANDING_SLIDE_CONTENT,
    keyInsight: BRANDING_SLIDE_INSIGHT,
    visualStyle: {
      backgroundColor: prevSlide?.visualStyle?.backgroundColor || "#0b0f19",
      textColor: prevSlide?.visualStyle?.textColor || "#ffffff",
      accentColor: prevSlide?.visualStyle?.accentColor || "#6366f1",
      vibe: "Corporate Branding"
    }
  };
}

export async function analyzeAndTransformPDF(pages: string[], textPerPage: string[]): Promise<BookletMetadata> {
  assertApiKey();
  try {
    const pageCount = pages.length;
    const dataParts = pages.map((base64, i) => {
      const data = base64.split(',')[1];
      return [
        { inlineData: { mimeType: 'image/jpeg', data: data } },
        { text: `[ORIGINAL_SLIDE_DATA_PAGE_${i + 1}]: ${textPerPage[i]}` }
      ];
    }).flat();

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          parts: [
            {
              text: `You are a world-class mobile UI/UX designer. 
              Convert the provided ${pageCount} landscape slides into a high-end mobile portrait booklet.
              1. EVERY SINGLE PAGE must have an entry (Exactly ${pageCount} items).
              2. Design a clean visual style for each.
              3. Provide Title, 3-5 bullet points, and a Key Insight.
              Respond ONLY with JSON.`
            },
            ...dataParts
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            author: { type: Type.STRING },
            summary: { type: Type.STRING },
            suggestedCategory: { type: Type.STRING },
            recreatedSlides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  content: { type: Type.ARRAY, items: { type: Type.STRING } },
                  keyInsight: { type: Type.STRING },
                  visualStyle: {
                    type: Type.OBJECT,
                    properties: {
                      backgroundColor: { type: Type.STRING },
                      textColor: { type: Type.STRING },
                      accentColor: { type: Type.STRING },
                      vibe: { type: Type.STRING }
                    },
                    required: ["backgroundColor", "textColor", "accentColor", "vibe"]
                  }
                },
                required: ["slideNumber", "title", "content", "keyInsight", "visualStyle"]
              }
            }
          },
          required: ["title", "author", "summary", "suggestedCategory", "recreatedSlides"]
        }
      }
    });

    const result = parseBookletResponse(response.text);
    const last = result.recreatedSlides[result.recreatedSlides.length - 1];
    result.recreatedSlides.push(getBrandingSlide(last, result.recreatedSlides.length + 1));
    return result;
  } catch (error) {
    console.error("Gemini PDF Reconstruction Error:", error);
    throw new Error(`Failed to reconstruct slides: ${getErrorMessage(error)}`, { cause: error });
  }
}

export async function analyzeAndTransformVideo(videoBase64: string, mimeType: string): Promise<BookletMetadata> {
  assertApiKey();
  try {
    const data = videoBase64.split(',')[1];
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          parts: [
            {
              text: `You are an expert content curator and UI/UX designer. 
              Watch this video and extract the key information into a portrait-style digital booklet.
              
              CRITICAL RULES:
              1. Produce a MAXIMUM of 10 slides summarizing the video content.
              2. For each slide, determine a high-end mobile-friendly visual style (backgroundColor, textColor, accentColor).
              3. Each slide should have a clear Title, 3-5 summary bullet points, and a Key Insight.
              4. The slides should logically flow through the narrative of the video.
              
              Respond ONLY with the JSON structure.`
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: data
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            author: { type: Type.STRING },
            summary: { type: Type.STRING },
            suggestedCategory: { type: Type.STRING },
            recreatedSlides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  content: { type: Type.ARRAY, items: { type: Type.STRING } },
                  keyInsight: { type: Type.STRING },
                  visualStyle: {
                    type: Type.OBJECT,
                    properties: {
                      backgroundColor: { type: Type.STRING },
                      textColor: { type: Type.STRING },
                      accentColor: { type: Type.STRING },
                      vibe: { type: Type.STRING }
                    },
                    required: ["backgroundColor", "textColor", "accentColor", "vibe"]
                  }
                },
                required: ["slideNumber", "title", "content", "keyInsight", "visualStyle"]
              }
            }
          },
          required: ["title", "author", "summary", "suggestedCategory", "recreatedSlides"]
        }
      }
    });

    const result = parseBookletResponse(response.text);
    const last = result.recreatedSlides[result.recreatedSlides.length - 1];
    // Add the mandatory Lockwood & Carter slide as slide N+1
    result.recreatedSlides.push(getBrandingSlide(last, result.recreatedSlides.length + 1));
    return result;
  } catch (error) {
    console.error("Gemini Video Reconstruction Error:", error);
    throw new Error(`Failed to extract information from video: ${getErrorMessage(error)}`, { cause: error });
  }
}
