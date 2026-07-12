
import { GoogleGenAI, Part, Type } from "@google/genai";
import { BookletMetadata, PortraitSlide } from "../types";

// Initialize the GoogleGenAI client strictly using process.env.API_KEY as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL = 'gemini-3-flash-preview';

const BRANDING_SLIDE_TITLE = "Lockwood and Carter";
const BRANDING_SLIDE_CONTENT = [
  "Professional Consultation & Services",
  "Phone: +971 56 4144401",
  "Email: info@lockwoodandcarter.com",
  "Website: www.lockwoodandcarter.com"
];
const BRANDING_SLIDE_INSIGHT = "Contact us today to discuss your strategic requirements and professional needs.";

// Shared response schema for both PDF and video reconstruction requests.
const BOOKLET_RESPONSE_SCHEMA = {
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
};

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

/** Strips the `data:*;base64,` prefix from a data URL, returning the raw base64 payload. */
function stripDataUrlPrefix(dataUrl: string): string {
  return dataUrl.split(',')[1];
}

/**
 * Sends the given prompt parts to Gemini using the shared booklet schema, parses the
 * JSON response, and appends the mandatory Lockwood & Carter branding slide.
 */
async function generateBooklet(parts: Part[], errorMessage: string): Promise<BookletMetadata> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: BOOKLET_RESPONSE_SCHEMA
      }
    });

    const result = JSON.parse(response.text || '{}') as BookletMetadata;
    const last = result.recreatedSlides[result.recreatedSlides.length - 1];
    result.recreatedSlides.push(getBrandingSlide(last, result.recreatedSlides.length + 1));
    return result;
  } catch (error) {
    console.error(`${errorMessage}:`, error);
    throw new Error(errorMessage);
  }
}

export async function analyzeAndTransformPDF(pages: string[], textPerPage: string[]): Promise<BookletMetadata> {
  const pageCount = pages.length;
  const dataParts: Part[] = pages.flatMap((base64, i) => [
    { inlineData: { mimeType: 'image/jpeg', data: stripDataUrlPrefix(base64) } },
    { text: `[ORIGINAL_SLIDE_DATA_PAGE_${i + 1}]: ${textPerPage[i]}` }
  ]);

  return generateBooklet(
    [
      {
        text: `You are a world-class mobile UI/UX designer. 
        Convert the provided ${pageCount} landscape slides into a high-end mobile portrait booklet.
        1. EVERY SINGLE PAGE must have an entry (Exactly ${pageCount} items).
        2. Design a clean visual style for each.
        3. Provide Title, 3-5 bullet points, and a Key Insight.
        Respond ONLY with JSON.`
      },
      ...dataParts
    ],
    "Failed to reconstruct slides."
  );
}

export async function analyzeAndTransformVideo(videoBase64: string, mimeType: string): Promise<BookletMetadata> {
  return generateBooklet(
    [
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
          data: stripDataUrlPrefix(videoBase64)
        }
      }
    ],
    "Failed to extract information from video."
  );
}
