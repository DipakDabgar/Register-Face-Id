import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { User } from '../types';

// Lazily initialize to avoid errors on module load if key is missing.
// The functions will handle the check.
const getAi = () => {
    if (!process.env.API_KEY) {
        return null;
    }
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export interface ValidationResponse {
    isValid: boolean;
    error?: 'API_KEY_MISSING' | 'API_CALL_FAILED' | 'VALIDATION_FAILED';
}

/**
 * Validates if the provided image contains a clear, single human face.
 * @param imageBase64 The base64 encoded image string.
 * @returns An object indicating if the face is valid and a potential error.
 */
export async function validateFaceImage(imageBase64: string): Promise<ValidationResponse> {
  const ai = getAi();
  if (!ai) {
      return { isValid: false, error: 'API_KEY_MISSING' };
  }

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
            parts: [
                { text: "Analyze the following image. Is it a clear photograph of a single human face, suitable for a profile picture? Respond with only 'YES' or 'NO'." },
                { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } }
            ]
        }
    });
    const text = response.text.trim().toUpperCase();
    if (text === 'YES') {
        return { isValid: true };
    }
    return { isValid: false, error: 'VALIDATION_FAILED' };
  } catch (error) {
    console.error("Error validating face image with Gemini:", error);
    return { isValid: false, error: 'API_CALL_FAILED' };
  }
}

export interface RecognitionResponse {
    matchIndex: number; // -1 for no match, -2 for spoof
    error?: 'API_KEY_MISSING' | 'API_CALL_FAILED';
}

/**
 * Finds a matching face from a list of registered users, including a liveness check.
 * @param recognitionImageBase64 The base64 image of the face to recognize.
 * @param userProfiles An array of registered user profiles.
 * @returns An object with the index of the matching user and a potential error.
 */
export async function findMatchingFace(recognitionImageBase64: string, userProfiles: User[]): Promise<RecognitionResponse> {
    if (userProfiles.length === 0) {
        return { matchIndex: -1 };
    }

    const ai = getAi();
    if (!ai) {
        return { matchIndex: -1, error: 'API_KEY_MISSING' };
    }

    try {
        const promptIntro = "You are a highly accurate face recognition and liveness detection system. Your task is to identify which person from a gallery of candidates matches a primary image. You must also verify the primary image is of a live person.";
        const promptInstruction = "First, analyze the PRIMARY IMAGE to determine if it's a live person, not a photo or a picture on a screen. If it is not a live person (a spoof attempt), respond with only the number -2. If it is a live person, compare it to the gallery. Respond with the zero-based index of the matching candidate. If no candidate is a confident match, respond with -1. Only return a single number: the index, -1, or -2.";

        const parts: any[] = [
            { text: promptIntro },
            { text: "--- PRIMARY IMAGE ---" },
            { inlineData: { mimeType: 'image/jpeg', data: recognitionImageBase64 } },
            { text: "--- GALLERY OF CANDIDATES ---" },
        ];

        userProfiles.forEach((user, index) => {
            parts.push({ text: `Candidate Index: ${index}` });
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: user.imageBase64 } });
        });
        
        parts.push({ text: promptInstruction });

        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts }
        });
        
        const text = response.text.trim();
        const matchIndex = parseInt(text, 10);

        if (isNaN(matchIndex) || matchIndex < -2) {
            console.error("Gemini did not return a valid index. Response:", text);
            return { matchIndex: -1, error: 'API_CALL_FAILED' };
        }

        return { matchIndex };
    } catch (error) {
        console.error("Error finding matching face with Gemini:", error);
        return { matchIndex: -1, error: 'API_CALL_FAILED' };
    }
}