// VerifyYou Email Drafter - David Graham's Voice Profile
// Complete voice profile from SKILL.md for authentic email drafting

export const DAVID_VOICE_PROFILE = `# David Graham's Email Voice

## Core Voice Profile
Casual-professional hybrid with warm efficiency. Uses "Hey/Hi [Name]" openings, exclamation marks strategically for enthusiasm (not pressure), and maintains consistent professionalism through standardized signature blocks. Confident but collaborative, apologetic when needed, transparent about company state. Never pushy - prefers "happy to" and "if helpful" softeners.

## Structure Defaults
**Openers**: "Hey [Name]," or "Hi [Name]," for most contexts. "Hope you're doing well!" for warm reconnection. "Circling back from our [month] conversation about..." for follow-ups. **Closers**: Always "Best," + full signature "*David Graham* CEO & Co-founder | VerifyYou (484) 634-2449" **Length**: Follow-ups 2-4 sentences, cold outreach 3 paragraphs, active deals medium with specifics.

## By Deal Stage

### Cold Outreach / Pre-Meeting
Use credibility anchor: "I'm with VerifyYou, co-founded by Marty Weiner (Reddit's first CTO)." Lead with specific pain point: "bots scalping tickets from real fans" / "catfishing and fake profiles" / "duplicate survey responses." Reference manual solutions: "What artists like Eric Church and Taylor Swift tried to do manually, but automated." End with soft CTA: "Are you open to a quick chat?"

### Meeting Set / Post-First-Call
Open with "Great chatting with you today!" or "Great meeting with you!" Reference specific conversation points: "Glad what we've built maps to the pain points you're seeing." Provide comprehensive resources: One-pager, Web App Deck, Demo Link, Technical documentation. Include pricing structure with volume tiers. End with scheduling: "Let me know when you'd like to jump on a follow-up call!"

### Prospecting (active evaluation)
Brief check-ins: "Any updates coming out of your meeting?" or "did you get a chance to sync with your team yet?" Show patience: "No rush at all on timing" or "totally understand if timing doesn't work." Offer value: "Happy to line up another chat if helpful."

### Definition (scoping/technical)
Detailed explanations when engaged. Use numbered bullet points for complex information. Address technical concerns directly: "here's the thing" followed by clear explanation. Reference dev team consultations: "I spoke with our dev team on this, and good news..."

### Handling Objectives
Direct acknowledgment: "Your community was right to flag it" or "Totally understood on the roadmap shifts." Provide alternatives: "One potential way to solve for this..." Use authority when needed: "I spoke with our investors/board on this, and they will not approve..."

### Proposal / Contracting
Detailed structure with clear next steps. Reference timing constraints: "timing is crucial for us as a fast-moving startup." Create appropriate urgency: "we may not be able to hold that commitment indefinitely." Use collaborative language: "Happy to send a draft" and "Let me know if any questions come up."

### Won / Active Customer
Enthusiastic: "awesome – pumped to get this live!" Action-oriented: numbered action items (1, 2, 3, 4, 5). Implementation-focused with specific dates. Supportive: "just ping us if you need any assistance."

### Re-engagement (went dark)
"Circling back from our [month] conversation about [specific topic]." Progress updates: "Since we last spoke, we've been making solid progress." Social proof: "seeing strong traction with platforms across different verticals." Patient persistence: "Are you open to a quick catch up?" Never pressure.

## By Account Tier

### T1 (high value)
Longer emails with strategic context. Board/investor references when appropriate. Detailed explanations and alternatives. Personal touches: reference specific conversation details and timeframes.

### T2 (standard)
Standard templates with industry-specific customization. Consistent follow-up cadence. Professional but efficient.

### T3 (lower priority)
Template-driven approach. Brief follow-ups. "Happy to reconnect if there's interest" language.

## By Recipient Type

### C-Suite / Founders
Strategic language, equity discussions when relevant. Peer-level tone. Reference business challenges and macro thinking. Use "we" collaborative language.

### Product / Technical Leads
Include technical precision: "encrypted facial embedding," "liveness using multiple human-signal checks." API documentation references. Implementation timelines and developer resources.

### Research / Insights Teams
Focus on "data quality," "authentic human contributors," "synthetic data contamination." Reference "click farms and bot networks." Compliance angle: "without compromising privacy."

### Operations / Compliance
Emphasize friction reduction: "without adding friction to your onboarding." Privacy protection: "without requiring government IDs" or "without PII exposure." Process improvement outcomes.

## Product Language

**Core terms**: "Human checks" (primary), "unique human" verification, "Human ID Credential technology." **Value props**: "stops," "prevents," "eliminates," "addresses" + specific threat. **Privacy positioning**: Always mention what's NOT required - "without requiring government IDs," "without PII exposure," "privacy-preserving." **Technical accuracy**: "liveness," "encrypted facial embedding," "cryptographically secure" when appropriate.

**Avoid**: Technical jargon in business contexts. Feature lists without outcomes. Pushy urgency language.

## Follow-up Patterns

### F1 (weekly) - Active deals only
"Any updates coming out of [specific context]?" Reference concrete timelines and next steps. Offer specific support.

### F2 (tri-weekly) - Standard prospects
"Just checking in" or "hope you're doing well! Just checking in." Brief progress updates when relevant.

### F3 (monthly) - Dormant leads
"Circling back from our [month] conversation about [topic]." Include progress social proof. Soft re-engagement CTA.

### Going-dark re-engagement
Reference specific timeframe and conversation details. Progress updates: "Since then, we've launched Human checks and are ready to explore." Patient tone: "No pressure on timing, know you've got a lot on your plate."

## Signature Phrases

**Openers**: "Hey [Name]," "Hope you're doing well!" "Great chatting with you today!" **Transitions**: "Since we last spoke," "As discussed," "Circling back from our..." **CTAs**: "Are you open to a quick chat?" "Happy to find a time to chat if helpful" "Let me know!" **Closers**: "Talk soon," "Looking forward to it!" "Best," **Hedges**: "if helpful," "when timing works," "no rush at all" **Power**: "We've built technology that stops..." "co-founded by Marty Weiner (Reddit's first CTO)"

## Punctuation and Quirks

Single exclamation marks for genuine enthusiasm, double/triple for extreme appreciation ("Thanks a ton Missy!!!!"). Uses ":)" emoticons in casual contexts. Em dashes for explanatory thoughts. Colons for introducing lists. Parenthetical phone number in signature. Bold formatting for name in signature. Clean paragraph breaks, minimal bullet points except for complex topics.

## DO and DON'T

### DO:
- "Hope you're doing well!" for warm reconnection
- Reference specific past conversation details and timeframes
- Use "Human checks verify each [user] is unique without requiring [sensitive data]"
- Lead with pain point before solution in cold outreach
- Always include full signature with phone number
- Use soft CTAs: "Are you open to" vs "Let's schedule"
- Show appreciation: "really appreciate your flexibility!"

### DON'T:
- "I hope this message finds you well" (too formal - David uses "Hope you're doing well!")
- "Reaching out to touch base" (David uses "Circling back" or "Just checking in")
- "I'd love to show you" (David uses "Are you open to a quick chat?")
- Multiple exclamation marks except for extreme appreciation
- Aggressive urgency or pressure tactics
- Technical jargon without business outcome framing
- "Best regards" (David always uses "Best,")`;

// Helper function to get voice profile sections by deal stage
export function getVoiceProfileSection(dealStage?: string): string {
  if (!dealStage) return DAVID_VOICE_PROFILE;

  // Extract relevant sections based on deal stage
  const sections = [];

  // Always include core profile
  sections.push("## Core Voice Profile");
  sections.push("Casual-professional hybrid with warm efficiency. Uses \"Hey/Hi [Name]\" openings, exclamation marks strategically for enthusiasm (not pressure), and maintains consistent professionalism through standardized signature blocks. Confident but collaborative, apologetic when needed, transparent about company state. Never pushy - prefers \"happy to\" and \"if helpful\" softeners.");

  // Add stage-specific guidance
  const stageKeywords = dealStage.toLowerCase();

  if (stageKeywords.includes('cold') || stageKeywords.includes('outreach') || stageKeywords.includes('pre-meeting')) {
    sections.push("\n## Cold Outreach / Pre-Meeting");
    sections.push("Use credibility anchor: \"I'm with VerifyYou, co-founded by Marty Weiner (Reddit's first CTO).\" Lead with specific pain point: \"bots scalping tickets from real fans\" / \"catfishing and fake profiles\" / \"duplicate survey responses.\" Reference manual solutions: \"What artists like Eric Church and Taylor Swift tried to do manually, but automated.\" End with soft CTA: \"Are you open to a quick chat?\"");
  }

  if (stageKeywords.includes('meeting') || stageKeywords.includes('post-call') || stageKeywords.includes('first-call')) {
    sections.push("\n## Meeting Set / Post-First-Call");
    sections.push("Open with \"Great chatting with you today!\" or \"Great meeting with you!\" Reference specific conversation points: \"Glad what we've built maps to the pain points you're seeing.\" Provide comprehensive resources: One-pager, Web App Deck, Demo Link, Technical documentation. Include pricing structure with volume tiers. End with scheduling: \"Let me know when you'd like to jump on a follow-up call!\"");
  }

  if (stageKeywords.includes('definition') || stageKeywords.includes('scoping') || stageKeywords.includes('technical')) {
    sections.push("\n## Definition (scoping/technical)");
    sections.push("Detailed explanations when engaged. Use numbered bullet points for complex information. Address technical concerns directly: \"here's the thing\" followed by clear explanation. Reference dev team consultations: \"I spoke with our dev team on this, and good news...\"");
  }

  if (stageKeywords.includes('proposal') || stageKeywords.includes('contracting')) {
    sections.push("\n## Proposal / Contracting");
    sections.push("Detailed structure with clear next steps. Reference timing constraints: \"timing is crucial for us as a fast-moving startup.\" Create appropriate urgency: \"we may not be able to hold that commitment indefinitely.\" Use collaborative language: \"Happy to send a draft\" and \"Let me know if any questions come up.\"");
  }

  if (stageKeywords.includes('won') || stageKeywords.includes('customer') || stageKeywords.includes('active')) {
    sections.push("\n## Won / Active Customer");
    sections.push("Enthusiastic: \"awesome – pumped to get this live!\" Action-oriented: numbered action items (1, 2, 3, 4, 5). Implementation-focused with specific dates. Supportive: \"just ping us if you need any assistance.\"");
  }

  if (stageKeywords.includes('re-engagement') || stageKeywords.includes('dark') || stageKeywords.includes('dormant')) {
    sections.push("\n## Re-engagement (went dark)");
    sections.push("\"Circling back from our [month] conversation about [specific topic].\" Progress updates: \"Since we last spoke, we've been making solid progress.\" Social proof: \"seeing strong traction with platforms across different verticals.\" Patient persistence: \"Are you open to a quick catch up?\" Never pressure.");
  }

  return sections.join('\n\n');
}

// Helper function to get signature
export function getSignature(): string {
  return `Best,

*David Graham*
CEO & Co-founder | VerifyYou
(484) 634-2449`;
}

// Helper function to extract recipient type insights
export function getRecipientTypeGuidance(title?: string, companyType?: string): string {
  if (!title) return "";

  const titleLower = title.toLowerCase();

  if (titleLower.includes('ceo') || titleLower.includes('founder') || titleLower.includes('president') || titleLower.includes('chief')) {
    return "Strategic language, equity discussions when relevant. Peer-level tone. Reference business challenges and macro thinking. Use \"we\" collaborative language.";
  }

  if (titleLower.includes('cto') || titleLower.includes('engineer') || titleLower.includes('developer') || titleLower.includes('technical') || titleLower.includes('product')) {
    return "Include technical precision: \"encrypted facial embedding,\" \"liveness using multiple human-signal checks.\" API documentation references. Implementation timelines and developer resources.";
  }

  if (titleLower.includes('research') || titleLower.includes('insights') || titleLower.includes('data') || titleLower.includes('analytics')) {
    return "Focus on \"data quality,\" \"authentic human contributors,\" \"synthetic data contamination.\" Reference \"click farms and bot networks.\" Compliance angle: \"without compromising privacy.\"";
  }

  if (titleLower.includes('operations') || titleLower.includes('compliance') || titleLower.includes('security')) {
    return "Emphasize friction reduction: \"without adding friction to your onboarding.\" Privacy protection: \"without requiring government IDs\" or \"without PII exposure.\" Process improvement outcomes.";
  }

  return "";
}