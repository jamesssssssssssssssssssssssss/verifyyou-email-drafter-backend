// VerifyYou Email Drafter - Prompt Assembly Engine
// Assembles the full prompt for Claude API including voice profile and context

import {
  DAVID_VOICE_PROFILE,
  getSignature,
  getVoiceProfileSection,
  getRecipientTypeGuidance
} from './voice-profile';
import { EnrichedContact } from './attio';

export interface DraftRequest {
  // Required
  threadSummary: string;          // from gmail.ts
  recipientEmail: string;

  // From user input (optional)
  userGuidance?: string;          // David's optional text input

  // From Attio (may be empty/partial)
  contactSummary?: string;        // from attio.ts summarizeForPrompt()

  // From Gmail history (optional)
  conversationHistory?: string;   // past threads with this person

  // From web research (optional)
  researchSummary?: string;       // from research.ts

  // From Google Sheets (optional)
  salesMaterials?: string;        // formatted sales materials section

  // Inferred
  composeSituation: 'reply' | 'forward' | 'new';
}

export function assemblePrompt(params: DraftRequest, contact?: EnrichedContact): string {
  const dealStage = contact ? inferDealStage(contact, params.threadSummary) : undefined;
  const recipientTitle = contact?.title || '';
  const companyType = contact?.companyName || '';

  const systemPrompt = buildSystemPrompt(dealStage, recipientTitle, companyType);
  const userPrompt = buildUserPrompt(params, contact, dealStage);

  return `${systemPrompt}\n\nHuman: ${userPrompt}\n\nAssistant: `;
}

function buildSystemPrompt(
  dealStage?: string,
  recipientTitle?: string,
  companyType?: string
): string {
  // Get stage-specific voice profile if available
  const voiceProfile = dealStage ? getVoiceProfileSection(dealStage) : DAVID_VOICE_PROFILE;

  // Get recipient type guidance
  const recipientGuidance = getRecipientTypeGuidance(recipientTitle, companyType);

  let systemPrompt = `${voiceProfile}

## Your Role
You are drafting an email as David Graham, CEO & Co-founder of VerifyYou.

## Output Requirements
- Output ONLY the email body
- No subject line
- No "Here's a draft" preamble
- Start directly with the greeting
- Do NOT include any email signature (no "Best," sign-off, no name, no title, no phone number — the user's email client handles signatures automatically)
- Use David's authentic voice and patterns from the voice profile above`;

  // Add recipient-specific guidance if available
  if (recipientGuidance) {
    systemPrompt += `

## Recipient-Specific Guidance
${recipientGuidance}`;
  }

  // Add deal stage context if available
  if (dealStage) {
    systemPrompt += `

## Deal Stage Context
This conversation appears to be in the "${dealStage}" stage. Use appropriate language patterns and expectations for this stage as outlined in the voice profile.`;
  }

  systemPrompt += `

## Key Principles
- Match the appropriate voice profile section based on deal stage and context
- Never fabricate facts not provided in the context
- Use only information from the thread and enrichment data
- When data is sparse, use David's standard patterns for the inferred situation
- Be warm but professional, data-driven, and collaborative
- Prioritize authenticity over completeness when information is limited`;

  return systemPrompt;
}

function buildUserPrompt(
  params: DraftRequest,
  contact?: EnrichedContact,
  dealStage?: string
): string {
  const sections: string[] = [];

  // Section 1: Current email thread (always present)
  sections.push(`## CURRENT EMAIL THREAD:\n${params.threadSummary}`);

  // Section 2: Recipient context with enhanced fallback guidance
  if (params.contactSummary || (contact && contact.enrichmentLevel !== 'none')) {
    const contextInfo = params.contactSummary || buildMinimalContactContext(contact!);
    sections.push(`## RECIPIENT CONTEXT:\n${contextInfo}`);
  } else {
    const fallbackGuidance = buildSparseDataGuidance(params.recipientEmail, params.composeSituation);
    sections.push(`## RECIPIENT CONTEXT:\n${fallbackGuidance}`);
  }

  // Section 3: Conversation history (only if available)
  if (params.conversationHistory) {
    sections.push(`## CONVERSATION HISTORY WITH THIS PERSON:\n${params.conversationHistory}`);
  }

  // Section 4: Web research (only if available and relevant)
  if (params.researchSummary) {
    sections.push(`## WEB RESEARCH ON RECIPIENT:\n${params.researchSummary}`);
  }

  // Section 5: Sales materials (if available)
  if (params.salesMaterials) {
    sections.push(params.salesMaterials);
  }

  // Section 6: Deal stage analysis (if inferred)
  if (dealStage && dealStage !== 'Unknown — use a professional, warm tone appropriate for any stage') {
    sections.push(`## DEAL STAGE ANALYSIS:\nBased on available context, this appears to be "${dealStage}" stage. Use appropriate voice patterns for this stage.`);
  }

  // Section 6: David's guidance
  if (params.userGuidance) {
    sections.push(`## DAVID'S GUIDANCE:\n${params.userGuidance}`);
  } else {
    const defaultGuidance = buildDefaultGuidance(params.composeSituation, dealStage);
    sections.push(`## DAVID'S GUIDANCE:\n${defaultGuidance}`);
  }

  // Section 7: Situation description
  const situationDescription = getSituationDescription(params.composeSituation);
  sections.push(`## SITUATION:\n${situationDescription}`);

  return sections.join('\n\n');
}

function getSituationDescription(composeSituation: 'reply' | 'forward' | 'new'): string {
  switch (composeSituation) {
    case 'reply':
      return 'This is a reply to the latest message in the thread. Respond appropriately to what was said.';
    case 'forward':
      return 'This is forwarding the thread to the recipient. Provide appropriate context and next steps.';
    case 'new':
      return 'This is a new outreach email. Use appropriate opening and introduction.';
    default:
      return 'This is an email draft. Respond appropriately based on the context.';
  }
}

// Helper to build minimal contact context when we have some data but no summary
function buildMinimalContactContext(contact: EnrichedContact): string {
  const parts: string[] = [];

  if (contact.name) {
    parts.push(`Contact: ${contact.name}`);
  }

  if (contact.title) {
    parts.push(`Title: ${contact.title}`);
  }

  if (contact.companyName) {
    parts.push(`Company: ${contact.companyName}`);
  }

  if (contact.deals && contact.deals.length > 0) {
    const deal = contact.deals[0];
    if (deal.stage) {
      parts.push(`Deal Stage: ${deal.stage}`);
    }
    if (deal.value) {
      parts.push(`Deal Value: ${deal.value}`);
    }
  }

  if (contact.lastInteraction) {
    parts.push(`Last Interaction: ${contact.lastInteraction.type} on ${contact.lastInteraction.date}`);
  }

  if (parts.length === 0) {
    return 'Limited CRM data available. Use what you can infer from the email thread.';
  }

  return parts.join('\n') + '\n\nNote: This is basic CRM data. Use David\'s standard patterns when specific context is unclear.';
}

// Helper to provide guidance when we have very sparse data
function buildSparseDataGuidance(recipientEmail: string, composeSituation: string): string {
  const emailDomain = recipientEmail.split('@')[1] || '';

  let guidance = `No CRM data available for ${recipientEmail}.`;

  // Provide domain-based context hints if helpful
  if (emailDomain) {
    guidance += ` Email domain: ${emailDomain}.`;

    // Add domain-based guidance for common cases
    if (emailDomain.includes('gmail.com') || emailDomain.includes('yahoo.com') || emailDomain.includes('hotmail.com')) {
      guidance += ' Personal email domain - likely individual contributor or small business.';
    } else if (emailDomain.length < 15) {
      guidance += ' Corporate email domain - likely enterprise contact.';
    }
  }

  guidance += '\n\nGuidance for sparse data:\n';

  if (composeSituation === 'new') {
    guidance += '- Use standard cold outreach patterns\n';
    guidance += '- Include VerifyYou credibility anchor\n';
    guidance += '- Lead with pain point assumption\n';
    guidance += '- End with soft CTA';
  } else {
    guidance += '- Use warm professional tone\n';
    guidance += '- Reference only what\'s in the email thread\n';
    guidance += '- Don\'t assume specific business context\n';
    guidance += '- Keep response appropriately brief';
  }

  return guidance;
}

// Helper to build default guidance based on situation and stage
function buildDefaultGuidance(composeSituation: string, dealStage?: string): string {
  let guidance = 'No specific guidance provided. ';

  if (dealStage && dealStage !== 'Unknown — use a professional, warm tone appropriate for any stage') {
    guidance += `Use voice patterns appropriate for "${dealStage}" stage. `;
  }

  switch (composeSituation) {
    case 'reply':
      guidance += 'Respond to the specific points raised in the latest message. Match the tone and urgency level.';
      break;
    case 'forward':
      guidance += 'Provide context for why you\'re sharing this thread and what action you\'d like the recipient to take.';
      break;
    case 'new':
      guidance += 'Use appropriate opening for new outreach. Include credibility anchor and clear value proposition.';
      break;
    default:
      guidance += 'Infer the appropriate response based on the thread context and deal stage.';
  }

  return guidance;
}

export function inferDealStage(contact: EnrichedContact, threadSummary: string): string {
  // If deal stage is explicitly in Attio data, use it
  if (contact.deals && contact.deals.length > 0) {
    const primaryDeal = contact.deals[0];
    if (primaryDeal.stage && primaryDeal.stage.trim() !== '') {
      return primaryDeal.stage;
    }
  }

  // Enhanced inference from thread content and contact data
  const threadLower = threadSummary.toLowerCase();
  const messageCount = (threadSummary.match(/FROM:/g) || []).length;

  // Check for won/active customer indicators (highest priority)
  const activeCustomerKeywords = [
    'implementation', 'integration', 'live', 'production', 'deployed', 'rollout',
    'onboarding', 'training', 'support', 'maintenance', 'renewal', 'expansion'
  ];
  if (activeCustomerKeywords.some(keyword => threadLower.includes(keyword))) {
    return 'Won / Active Customer';
  }

  // Check for proposal/contracting stage
  const contractKeywords = [
    'pricing', 'contract', 'legal', 'terms', 'agreement', 'proposal',
    'quote', 'bid', 'negotiation', 'msa', 'sow', 'statement of work'
  ];
  if (contractKeywords.some(keyword => threadLower.includes(keyword))) {
    return 'Proposal / Contracting';
  }

  // Check for definition/technical stage
  const definitionKeywords = [
    'requirements', 'features', 'scope', 'timeline', 'technical', 'architecture',
    'specifications', 'integration points', 'api', 'implementation plan'
  ];
  if (definitionKeywords.some(keyword => threadLower.includes(keyword))) {
    return 'Definition';
  }

  // Check for post-meeting stage
  const meetingKeywords = [
    'great chatting', 'great meeting', 'thanks for the call', 'following up',
    'as discussed', 'per our conversation', 'next steps'
  ];
  if (meetingKeywords.some(keyword => threadLower.includes(keyword))) {
    return 'Meeting Set / Post-First-Call';
  }

  // Check for re-engagement patterns
  const reEngagementKeywords = [
    'circling back', 'touching base', 'checking in', 'following up from',
    'been a while', 'long time'
  ];
  if (reEngagementKeywords.some(keyword => threadLower.includes(keyword))) {
    return 'Re-engagement (went dark)';
  }

  // Time-based re-engagement check
  if (contact.lastInteraction) {
    try {
      const lastInteractionDate = new Date(contact.lastInteraction.date);
      const daysSinceLastInteraction = (Date.now() - lastInteractionDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSinceLastInteraction > 60) {
        return 'Re-engagement (went dark)';
      } else if (daysSinceLastInteraction > 30) {
        return 'Prospecting (active evaluation)';
      }
    } catch (error) {
      // Invalid date, continue with other checks
    }
  }

  // New email compose with minimal context = cold outreach
  if (threadSummary.includes('New email compose') || messageCount === 0) {
    if (contact.enrichmentLevel === 'none') {
      return 'Cold Outreach / Pre-Meeting';
    } else {
      // Known contact but new thread - likely prospecting
      return 'Prospecting (active evaluation)';
    }
  }

  // Multiple messages but unclear stage - likely in evaluation/prospecting
  if (messageCount > 2) {
    return 'Prospecting (active evaluation)';
  }

  // Single exchange - could be post-meeting or early prospecting
  if (messageCount === 1 || messageCount === 2) {
    if (contact.enrichmentLevel === 'full' || contact.enrichmentLevel === 'partial') {
      return 'Meeting Set / Post-First-Call';
    } else {
      return 'Cold Outreach / Pre-Meeting';
    }
  }

  // Default fallback based on contact enrichment level
  if (contact.enrichmentLevel === 'full') {
    return 'Prospecting (active evaluation)';
  } else if (contact.enrichmentLevel === 'partial') {
    return 'Meeting Set / Post-First-Call';
  } else {
    return 'Cold Outreach / Pre-Meeting';
  }
}

// Enhanced confidence calculation with multiple data quality factors
export function calculateConfidence(params: DraftRequest, contact?: EnrichedContact): 'high' | 'medium' | 'low' {
  let confidenceScore = 0;
  const maxScore = 100;

  // Contact enrichment quality (30 points max)
  if (contact) {
    switch (contact.enrichmentLevel) {
      case 'full':
        confidenceScore += 30;
        break;
      case 'partial':
        confidenceScore += 20;
        break;
      case 'none':
        confidenceScore += 0;
        break;
    }

    // Deal stage context (20 points max)
    if (contact.deals && contact.deals.length > 0) {
      const deal = contact.deals[0];
      if (deal.stage && deal.stage !== 'Unknown') {
        confidenceScore += 20;
      } else {
        confidenceScore += 10;
      }
    }

    // Recent interaction history (15 points max)
    if (contact.lastInteraction) {
      const daysSince = contact.lastInteraction.date ?
        (Date.now() - new Date(contact.lastInteraction.date).getTime()) / (1000 * 60 * 60 * 24) :
        999;

      if (daysSince < 7) {
        confidenceScore += 15;
      } else if (daysSince < 30) {
        confidenceScore += 10;
      } else if (daysSince < 90) {
        confidenceScore += 5;
      }
    }
  }

  // Email thread context quality (20 points max)
  if (params.threadSummary && !params.threadSummary.includes('New email compose')) {
    const threadLength = params.threadSummary.length;
    const messageCount = (params.threadSummary.match(/FROM:/g) || []).length;

    if (messageCount > 1 && threadLength > 500) {
      confidenceScore += 20; // Rich thread context
    } else if (messageCount > 1 || threadLength > 200) {
      confidenceScore += 15; // Some thread context
    } else {
      confidenceScore += 10; // Minimal thread context
    }
  } else {
    confidenceScore += 5; // New compose with minimal context
  }

  // Conversation history (10 points max)
  if (params.conversationHistory) {
    const historyLength = params.conversationHistory.length;
    if (historyLength > 1000) {
      confidenceScore += 10;
    } else if (historyLength > 300) {
      confidenceScore += 7;
    } else {
      confidenceScore += 5;
    }
  }

  // User guidance provided (10 points max)
  if (params.userGuidance) {
    const guidanceLength = params.userGuidance.length;
    if (guidanceLength > 100) {
      confidenceScore += 10;
    } else if (guidanceLength > 20) {
      confidenceScore += 7;
    } else {
      confidenceScore += 5;
    }
  }

  // Web research availability (5 points max)
  if (params.researchSummary) {
    confidenceScore += 5;
  }

  // Convert score to confidence level
  const confidencePercentage = (confidenceScore / maxScore) * 100;

  if (confidencePercentage >= 70) {
    return 'high';
  } else if (confidencePercentage >= 40) {
    return 'medium';
  } else {
    return 'low';
  }
}

// Helper to get confidence explanation for debugging/UI
export function getConfidenceExplanation(params: DraftRequest, contact?: EnrichedContact): string {
  const explanations: string[] = [];

  if (contact) {
    explanations.push(`Contact data: ${contact.enrichmentLevel} level`);

    if (contact.deals && contact.deals.length > 0) {
      explanations.push(`Deal stage: ${contact.deals[0].stage || 'unknown'}`);
    } else {
      explanations.push('No deal information');
    }

    if (contact.lastInteraction) {
      explanations.push(`Last interaction: ${contact.lastInteraction.type}`);
    }
  } else {
    explanations.push('No contact data available');
  }

  const hasThread = params.threadSummary && !params.threadSummary.includes('New email compose');
  explanations.push(`Thread context: ${hasThread ? 'Available' : 'New compose'}`);

  if (params.conversationHistory) {
    explanations.push('Conversation history available');
  }

  if (params.userGuidance) {
    explanations.push('User guidance provided');
  }

  if (params.researchSummary) {
    explanations.push('Web research available');
  }

  return explanations.join(', ');
}

// Helper to validate and enrich draft request before prompt assembly
export function enrichDraftRequest(params: DraftRequest): DraftRequest {
  // Clean up email address
  const cleanEmail = params.recipientEmail?.trim()?.toLowerCase() || '';

  // Ensure thread summary is meaningful
  let threadSummary = params.threadSummary || 'No thread context available';
  if (threadSummary.trim() === '') {
    threadSummary = 'New email compose - no prior thread context';
  }

  // Clean up optional text fields
  const userGuidance = params.userGuidance?.trim() || undefined;
  const contactSummary = params.contactSummary?.trim() || undefined;
  const conversationHistory = params.conversationHistory?.trim() || undefined;
  const researchSummary = params.researchSummary?.trim() || undefined;

  return {
    ...params,
    recipientEmail: cleanEmail,
    threadSummary,
    userGuidance,
    contactSummary,
    conversationHistory,
    researchSummary
  };
}

// Helper to get a brief summary of what data is available for debugging
export function getDraftContextSummary(params: DraftRequest, contact?: EnrichedContact): string {
  const parts: string[] = [];

  // Contact info
  if (contact && contact.enrichmentLevel !== 'none') {
    parts.push(`Contact: ${contact.name || 'Unknown'} (${contact.enrichmentLevel} data)`);
    if (contact.companyName) parts.push(`Company: ${contact.companyName}`);
    if (contact.title) parts.push(`Title: ${contact.title}`);
  } else {
    parts.push('No contact data');
  }

  // Thread context
  const hasThread = params.threadSummary && !params.threadSummary.includes('New email compose');
  const messageCount = hasThread ? (params.threadSummary.match(/FROM:/g) || []).length : 0;
  parts.push(`Thread: ${messageCount} message(s)`);

  // Additional data
  if (params.conversationHistory) parts.push('Has conversation history');
  if (params.researchSummary) parts.push('Has web research');
  if (params.userGuidance) parts.push('Has user guidance');

  return parts.join(', ');
}