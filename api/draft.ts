// VerifyYou Email Drafter - Draft API Endpoint
// Main endpoint that orchestrates draft generation

import { Request, Response } from 'express';
import { AttioClient, EnrichedContact } from '../lib/attio';
import { GmailClient, GmailThread } from '../lib/gmail';
import { ResearchClient } from '../lib/research';
import {
  assemblePrompt,
  DraftRequest,
  enrichDraftRequest,
  calculateConfidence,
  inferDealStage,
  getDraftContextSummary
} from '../lib/prompt';
import {
  fetchSalesMaterials,
  detectIndustry,
  getRelevantMaterials,
  formatMaterialsForPrompt
} from '../lib/sales-materials';
import Anthropic from '@anthropic-ai/sdk';

// Initialize Anthropic client with debug logging
console.log('🔑 Initializing Anthropic client...');
console.log('API key available:', !!process.env.ANTHROPIC_API_KEY);
console.log('API key length:', process.env.ANTHROPIC_API_KEY?.length || 0);

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

console.log('✅ Anthropic client initialized successfully');

const attioClient = new AttioClient(process.env.ATTIO_API_KEY!);
const researchClient = new ResearchClient(process.env.SERP_API_KEY);

export interface DraftApiRequest {
  threadId?: string;           // Gmail thread ID (for replies)
  recipientEmail: string;      // Who we're emailing
  threadContent?: string;      // Pre-extracted thread text (from extension)
  userGuidance?: string;       // Optional user input
  composeSituation: 'reply' | 'forward' | 'new';
  gmailAccessToken: string;    // For fetching thread/history server-side
  isRegenerate?: boolean;      // Flag for slight variation
}

export interface DraftApiResponse {
  draft: string;              // The email body
  confidence: 'high' | 'medium' | 'low';  // Based on enhanced scoring algorithm
  context: {
    attioFound: boolean;
    dealStage: string | null;
    enrichmentLevel: string;
    dataSourcesUsed: string[];  // e.g., ['attio', 'gmail_thread', 'web_research', 'conversation_history']
    contactName?: string;       // For UI display
    company?: string;           // For UI display
    confidenceExplanation?: string; // Optional debugging info
  };
  metadata: {
    requestId: string;
    processingTimeMs: number;
    modelUsed: string;
    promptLength: number;
    draftLength: number;
  };
}

export async function generateDraft(req: Request, res: Response): Promise<void> {
  const startTime = Date.now();
  const requestId = req.headers['x-request-id'] as string || Math.random().toString(36).substring(7);

  try {
    const {
      threadId,
      recipientEmail,
      threadContent,
      userGuidance,
      composeSituation,
      gmailAccessToken,
      isRegenerate = false
    }: DraftApiRequest = req.body;

    // Validate required fields (gmailAccessToken is now optional)
    if (!recipientEmail || !composeSituation) {
      res.status(400).json({
        error: 'Missing required fields: recipientEmail, composeSituation',
        requestId
      });
      return;
    }

    console.log(`🚀 [${requestId}] Generating draft for ${recipientEmail}, situation: ${composeSituation}`);

    // Initialize Gmail client only if we have a token
    const gmailClient = gmailAccessToken ? new GmailClient(gmailAccessToken) : null;

    // Start all enrichment in parallel with proper error handling
    console.log(`Starting parallel enrichment for ${recipientEmail}...`);

    // Attio enrichment
    let contact: EnrichedContact;
    try {
      contact = await attioClient.enrichContact(recipientEmail);
    } catch (error) {
      console.warn('Attio enrichment failed:', error instanceof Error ? error.message : error);
      contact = { email: recipientEmail, enrichmentLevel: 'none' as const };
    }

    // Gmail thread fetching (only if we have a Gmail client with a valid token)
    let thread: GmailThread | null = null;
    if (threadId && gmailClient) {
      try {
        thread = await gmailClient.getThread(threadId);
      } catch (error) {
        console.warn('Gmail thread fetch failed:', error instanceof Error ? error.message : error);
        thread = null;
      }
    }

    // Gmail conversation history (only if we have a Gmail client)
    let history: GmailThread[] = [];
    if (gmailClient) {
      try {
        history = await gmailClient.getRecentConversations(recipientEmail, 5);
      } catch (error) {
        console.warn('Gmail conversation history failed:', error instanceof Error ? error.message : error);
        history = [];
      }
    }

    // Sales materials from Google Sheet
    let salesMaterialsSection = '';
    try {
      const allMaterials = await fetchSalesMaterials();
      if (allMaterials.length > 0) {
        const industries = detectIndustry(
          threadContent || '',
          contact.enrichmentLevel !== 'none' ? attioClient.summarizeForPrompt(contact) : undefined,
          contact.companyName
        );
        const relevant = getRelevantMaterials(allMaterials, industries);
        salesMaterialsSection = formatMaterialsForPrompt(relevant);
        if (salesMaterialsSection) {
          console.log(`Sales materials: ${relevant.length} relevant (industries: ${industries.join(', ')})`);
        }
      }
    } catch (error) {
      console.warn('Sales materials fetch failed:', error instanceof Error ? error.message : error);
    }

    // Log enrichment results
    console.log(`Enrichment complete - Contact: ${contact.enrichmentLevel}, Thread: ${!!thread}, History: ${history.length} conversations`);

    // Web research (only if Attio data is sparse and research client available)
    let researchSummary = '';
    const dataSourcesUsed: string[] = [];

    if (thread || threadContent) {
      dataSourcesUsed.push('gmail_thread');
    }

    if (contact.enrichmentLevel !== 'none') {
      dataSourcesUsed.push('attio');
    }

    if (history.length > 0) {
      dataSourcesUsed.push('conversation_history');
    }

    if (salesMaterialsSection) {
      dataSourcesUsed.push('sales_materials');
    }

    // Only do web research if we have sparse data and research is available
    if (researchClient && contact.enrichmentLevel !== 'full' && researchClient.shouldResearch(contact)) {
      try {
        console.log('Initiating web research for sparse contact data...');

        const personResearch = contact.name ?
          await researchClient.researchPerson(contact.name, contact.companyName) :
          { name: '', snippets: [] };

        const companyResearch = contact.companyName ?
          await researchClient.researchCompany(contact.companyName) :
          { domain: '', snippets: [] };

        researchSummary = researchClient.summarizeResearch(personResearch, companyResearch);

        if (researchSummary && researchSummary.trim() !== '') {
          dataSourcesUsed.push('web_research');
          console.log('Web research completed successfully');
        }
      } catch (error) {
        console.warn('Web research failed:', error instanceof Error ? error.message : error);
      }
    }

    // Assemble prompt using enhanced functions
    const rawDraftRequest: DraftRequest = {
      threadSummary: (thread && gmailClient) ? gmailClient.summarizeThread(thread) : threadContent || 'New email compose',
      recipientEmail,
      userGuidance,
      contactSummary: contact.enrichmentLevel !== 'none' ? attioClient.summarizeForPrompt(contact) : undefined,
      conversationHistory: (history.length > 0 && gmailClient) ?
        history.map((h: GmailThread) => gmailClient.summarizeThread(h)).join('\n\n---\n\n') :
        undefined,
      researchSummary: researchSummary && researchSummary.trim() !== '' ? researchSummary : undefined,
      salesMaterials: salesMaterialsSection || undefined,
      composeSituation
    };

    // Enrich and validate the request
    const draftRequest = enrichDraftRequest(rawDraftRequest);

    // Infer deal stage for enhanced context
    const dealStage = inferDealStage(contact, draftRequest.threadSummary);

    // Calculate confidence using enhanced scoring
    const confidence = calculateConfidence(draftRequest, contact);

    // Get context summary for logging
    const contextSummary = getDraftContextSummary(draftRequest, contact);
    console.log(`Draft context: ${contextSummary}, Deal stage: ${dealStage}, Confidence: ${confidence}`);

    // Assemble the enhanced prompt
    const prompt = assemblePrompt(draftRequest, contact);

    // Call Claude API with latest model
    console.log('Calling Claude API for draft generation...');

    try {
      const response = await anthropic.messages.create({
        model: 'claude-opus-4-20250514', // Using Claude Sonnet 4
        max_tokens: 2000,
        temperature: isRegenerate ? 0.8 : 0.7, // Slightly more variation for regenerate
        messages: [{ role: 'user', content: prompt }]
      });

      if (!response.content || response.content.length === 0) {
        throw new Error('Empty response from Claude API');
      }

      const draft = response.content[0]?.type === 'text' ? response.content[0].text : '';

      if (!draft || draft.trim() === '') {
        throw new Error('Claude API returned empty draft content');
      }

      console.log(`Claude API successful - Draft length: ${draft.length} characters`);

      // Use the enhanced confidence calculation (already calculated above)

      const processingTime = Date.now() - startTime;

      // Prepare enhanced response with full metadata
      const result: DraftApiResponse = {
        draft: draft.trim(),
        confidence,
        context: {
          attioFound: contact.enrichmentLevel !== 'none',
          dealStage: dealStage !== 'Unknown — use a professional, warm tone appropriate for any stage' ? dealStage : null,
          enrichmentLevel: contact.enrichmentLevel,
          dataSourcesUsed,
          contactName: contact.name || undefined,
          company: contact.companyName || undefined,
          confidenceExplanation: process.env.NODE_ENV === 'development' ?
            require('../lib/prompt').getConfidenceExplanation(draftRequest, contact) :
            undefined
        },
        metadata: {
          requestId,
          processingTimeMs: processingTime,
          modelUsed: 'claude-opus-4-20250514',
          promptLength: prompt.length,
          draftLength: draft.length
        }
      };

      console.log(`✅ [${requestId}] Draft generated successfully`);
      console.log(`   Confidence: ${confidence}`);
      console.log(`   Deal stage: ${dealStage}`);
      console.log(`   Sources: ${dataSourcesUsed.join(', ')}`);
      console.log(`   Processing time: ${processingTime}ms`);
      console.log(`   Draft length: ${draft.length} characters`);

      res.json(result);

    } catch (claudeError) {
      console.error('Claude API error:', claudeError);
      throw new Error(`Claude API failed: ${claudeError instanceof Error ? claudeError.message : 'Unknown error'}`);
    }

  } catch (error) {
    console.error('❌ Draft generation failed:', error);

    // Determine appropriate status code based on error type
    let statusCode = 500;
    let errorMessage = 'Internal server error';

    if (error instanceof Error) {
      errorMessage = error.message;

      // Specific error handling
      if (error.message.includes('Gmail API authentication')) {
        statusCode = 401;
        errorMessage = 'Gmail authentication failed - token may be expired';
      } else if (error.message.includes('Claude API')) {
        statusCode = 503;
        errorMessage = 'AI service temporarily unavailable';
      } else if (error.message.includes('Missing required fields')) {
        statusCode = 400;
      }
    }

    res.status(statusCode).json({
      error: errorMessage,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    });
  }
}