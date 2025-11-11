/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import axios from 'axios';
import * as fs from 'fs';
import { GoogleGenAI, FileSearchStore } from "@google/genai";
import { Readable } from 'stream';

// --- Configuration ---
const CIRCULAR_DATA_FILE = "public/circular-data.json";
const RAG_STORE_NAME = "pf-circulars-store"; // You can change this to a different name

// --- Gemini AI Initialization ---
// Make sure to set the API_KEY environment variable before running this script.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

async function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findRagStore(displayName: string): Promise<FileSearchStore | undefined> {
    console.log(`Looking for RAG store with display name: ${displayName}`);
    const stores = await ai.fileSearchStores.list();
    for (const store of stores) {
        if (store.displayName === displayName) {
            console.log(`Found existing RAG store: ${store.name}`);
            return store;
        }
    }
    console.log("RAG store not found.");
    return undefined;
}

async function createRagStore(displayName: string): Promise<FileSearchStore> {
    console.log(`Creating new RAG store with display name: ${displayName}`);
    const ragStore = await ai.fileSearchStores.create({ config: { displayName } });
    console.log(`Created RAG store: ${ragStore.name}`);
    return ragStore;
}

async function uploadToRagStore(ragStoreName: string, file: { data: Buffer, mimeType: string, name: string }): Promise<void> {
    console.log(`Uploading file ${file.name} to RAG store ${ragStoreName}`);
    
    let op = await ai.fileSearchStores.uploadToFileSearchStore({
        fileSearchStoreName: ragStoreName,
        file: {
            uri: `data:${file.mimeType};base64,${file.data.toString('base64')}`,
            mimeType: file.mimeType,
            displayName: file.name,
        }
    });

    while (!op.done) {
        await delay(3000);
        op = await ai.operations.get({ operation: op });
    }
    console.log(`File ${file.name} uploaded successfully.`);
}

async function downloadPdf(pdfUrl: string): Promise<{ data: Buffer, name: string }> {
    if (!pdfUrl) {
        throw new Error("PDF URL is null or empty.");
    }
    console.log(`Downloading PDF: ${pdfUrl}`);
    const response = await axios.get(pdfUrl, { responseType: 'arraybuffer' });
    const data = Buffer.from(response.data);
    const name = pdfUrl.split('/').pop() || 'circular.pdf';
    return { data, name };
}

// --- Main Ingestion Logic ---
async function ingestCirculars() {
    if (!process.env.API_KEY) {
        console.error("API_KEY environment variable not set.");
        return;
    }

    console.log("Starting circulars ingestion...");

    // 1. Find or create the RAG store
    let ragStore = await findRagStore(RAG_STORE_NAME);
    if (!ragStore) {
        ragStore = await createRagStore(RAG_STORE_NAME);
    }
    const ragStoreName = ragStore.name;

    // 2. Load circulars data
    if (!fs.existsSync(CIRCULAR_DATA_FILE)) {
        console.error(`${CIRCULAR_DATA_FILE} not found. Please run 'npm run ingest' first.`);
        return;
    }
    const circulars = JSON.parse(fs.readFileSync(CIRCULAR_DATA_FILE, 'utf-8'));

    // 3. Ingest each circular
    for (const circular of circulars) {
        if (circular.english_pdf_link) {
            try {
                const pdfFile = await downloadPdf(circular.english_pdf_link);
                await uploadToRagStore(ragStoreName, {
                    data: pdfFile.data,
                    mimeType: 'application/pdf',
                    name: pdfFile.name,
                });
            } catch (error) {
                console.error(`Failed to ingest circular ${circular.serial_no}:`, error);
            }
        }
    }

    console.log("Finished circulars ingestion.");
}

// --- Main Execution ---
(async () => {
    await ingestCirculars();
    console.log("\nIngestion script finished.");
})();
