// Gemini API wrappers
import config from '../config/config.js';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: config.geminiAPI });

const summarySystemInstruction = `
You are an expert Senior Software Architect and Code Auditor. 
Your goal is to analyze a GitHub repository based on its File Tree and Key File Contents (README, Manifests).

You must generate a structured analysis in JSON format.
Focus on:
1. Identifying the core purpose of the project.
2. Extracting the Tech Stack (Languages, Frameworks, Tools).
3. Inferring the Architecture (e.g., "MVC", "Microservices", "ROS Nodes") based on folder structure.
4. listing key features.

Output strictly valid JSON. Do not include markdown code blocks.
`;

export async function getSummary(content: string) {
  const modelId = 'gemini-3-flash-preview'; // or 'gemini-1.5-flash' (Use a stable model)

  // We add the schema requirement directly to the user prompt for strict adherence
  const dynamicPrompt = `
    Analyze the following repository context:
    ${content}

    Return the result in this specific JSON schema:
    {
      "projectName": "String",
      "summary": "String (4 sentences max)",
      "techStack": ["String", "String"],
      "keyFeatures": ["String", "String", "String"],
      "architecture": {
        "style": "String (e.g., Monolithic, Event-Driven)",
        "explanation": "String (How the modules interact)"
      },
      "complexity": "String (Low/Medium/High)"
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      config: {
        systemInstruction: summarySystemInstruction,
        responseMimeType: 'application/json', // <--- THE MAGIC LINE (Forces JSON)
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: dynamicPrompt }],
        },
      ],
    });

    // Parse the text to ensure it's valid JSON before returning
    const jsonResponse = JSON.parse(response.text || '{}');
    console.log('Wizardry Analysis:', jsonResponse);

    return jsonResponse;
  } catch (error) {
    console.error('Gemini Error:', error);
    return null;
  }
}
