// VerifyYou Email Drafter - Enrichment API Endpoint
// Standalone endpoint for contact enrichment (for testing/debugging)

import { Request, Response } from 'express';
import { AttioClient } from '../lib/attio';
import { ResearchClient } from '../lib/research';

const attioClient = new AttioClient(process.env.ATTIO_API_KEY!);
const researchClient = new ResearchClient(process.env.SERP_API_KEY);

export interface EnrichRequest {
  email: string;
  includeResearch?: boolean;
}

export async function enrichContact(req: Request, res: Response): Promise<void> {
  try {
    const { email, includeResearch = true }: EnrichRequest = req.body;

    if (!email) {
      res.status(400).json({ error: 'Missing required field: email' });
      return;
    }

    console.log(`Enriching contact: ${email}`);

    // Get Attio data
    const contact = await attioClient.enrichContact(email);

    let researchSummary = '';
    if (includeResearch && researchClient.shouldResearch(contact)) {
      try {
        const personResearch = contact.name ?
          await researchClient.researchPerson(contact.name, contact.companyName) :
          { name: '', snippets: [] };

        const companyResearch = contact.companyDomain ?
          await researchClient.researchCompany(contact.companyDomain) :
          { domain: '', snippets: [] };

        researchSummary = researchClient.summarizeResearch(personResearch, companyResearch);
      } catch (error) {
        console.warn('Web research failed:', error);
      }
    }

    res.json({
      contact,
      contactSummary: attioClient.summarizeForPrompt(contact),
      researchSummary: researchSummary || null,
      sources: {
        attio: contact.enrichmentLevel !== 'none',
        research: !!researchSummary
      }
    });

  } catch (error) {
    console.error('Contact enrichment failed:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error'
    });
  }
}

// TODO: Add additional enrichment endpoints as needed
// - GET /api/enrich/attio/:email - Attio only
// - GET /api/enrich/research - Web research only
// - GET /api/enrich/test - Test all integrations