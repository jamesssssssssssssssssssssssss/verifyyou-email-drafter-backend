// VerifyYou Email Drafter - Attio CRM Client
// Handles contact enrichment with graceful fallbacks

import fetch from 'node-fetch';

export interface EnrichedContact {
  email: string;
  enrichmentLevel: 'none' | 'partial' | 'full';
  // Person fields — all optional
  name?: string;
  title?: string;
  phone?: string;
  linkedin?: string;
  // Company fields — all optional
  companyName?: string;
  companyDomain?: string;
  companyIndustry?: string;
  companySize?: string;
  // Deal fields — all optional
  deals?: {
    name: string;
    stage?: string;
    value?: number;
    lastActivity?: string;
  }[];
  // Interaction history — all optional
  lastInteraction?: {
    type: string;
    date: string;
    summary?: string;
  };
  notes?: string[];
  // Raw data for prompt context
  rawAttioData?: any;
}

export interface AttioContact {
  id: string;
  values: Record<string, any>;
}

export interface AttioCompany {
  id: string;
  values: Record<string, any>;
}

export interface AttioDeal {
  id: string;
  values: Record<string, any>;
}

export interface AttioInteraction {
  id: string;
  values: Record<string, any>;
  type: string;
}

export class AttioClient {
  private apiKey: string;
  private baseUrl = 'https://api.attio.com/v2';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request(endpoint: string, options: any = {}): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      if (!response.ok) {
        throw new Error(`Attio API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.warn(`Attio request failed for ${endpoint}:`, error);
      throw error;
    }
  }

  async findPersonByEmail(email: string): Promise<AttioContact | null> {
    try {
      const response = await this.request('/objects/people/records/query', {
        method: 'POST',
        body: JSON.stringify({
          filter: {
            field: 'email',
            operator: 'equals',
            value: email
          },
          limit: 1
        })
      });

      return response.data?.[0] || null;
    } catch (error) {
      console.warn(`Failed to find person by email ${email}:`, error);
      return null;
    }
  }

  async findCompanyByDomain(domain: string): Promise<AttioCompany | null> {
    try {
      const response = await this.request('/objects/companies/records/query', {
        method: 'POST',
        body: JSON.stringify({
          filter: {
            field: 'domain',
            operator: 'equals',
            value: domain
          },
          limit: 1
        })
      });

      return response.data?.[0] || null;
    } catch (error) {
      console.warn(`Failed to find company by domain ${domain}:`, error);
      return null;
    }
  }

  async getDealsForPerson(personId: string): Promise<AttioDeal[]> {
    try {
      // TODO: Implement actual Attio deals query
      // This would depend on how deals are linked to people in your Attio workspace
      const response = await this.request('/objects/deals/records/query', {
        method: 'POST',
        body: JSON.stringify({
          filter: {
            field: 'primary_contact',
            operator: 'equals',
            value: personId
          },
          limit: 10
        })
      });

      return response.data || [];
    } catch (error) {
      console.warn(`Failed to get deals for person ${personId}:`, error);
      return [];
    }
  }

  async getInteractionHistory(personId: string): Promise<AttioInteraction[]> {
    try {
      // TODO: Implement actual Attio interaction history query
      // This would include notes, emails, meetings, etc.
      // The exact implementation depends on your Attio workspace structure

      // Placeholder - would need to query multiple object types
      const interactions: AttioInteraction[] = [];

      // Get notes
      try {
        const notesResponse = await this.request('/objects/notes/records/query', {
          method: 'POST',
          body: JSON.stringify({
            filter: {
              field: 'person',
              operator: 'equals',
              value: personId
            },
            limit: 10,
            sort: { field: 'created_at', direction: 'desc' }
          })
        });
        interactions.push(...(notesResponse.data || []));
      } catch (error) {
        console.warn('Failed to fetch notes:', error);
      }

      return interactions;
    } catch (error) {
      console.warn(`Failed to get interaction history for person ${personId}:`, error);
      return [];
    }
  }

  async enrichContact(email: string): Promise<EnrichedContact> {
    try {
      console.log(`Enriching contact: ${email}`);

      // Find person
      const person = await this.findPersonByEmail(email);

      if (!person) {
        console.log(`No person found for ${email}`);
        return {
          email,
          enrichmentLevel: 'none'
        };
      }

      // Extract person data
      const personValues = person.values || {};
      const contact: EnrichedContact = {
        email,
        enrichmentLevel: 'partial',
        name: personValues.name?.first_name && personValues.name?.last_name ?
          `${personValues.name.first_name} ${personValues.name.last_name}` :
          personValues.name || undefined,
        title: personValues.title || undefined,
        phone: personValues.phone || undefined,
        linkedin: personValues.linkedin || undefined,
        rawAttioData: person
      };

      // Find company
      if (personValues.company_domain) {
        const company = await this.findCompanyByDomain(personValues.company_domain);
        if (company) {
          const companyValues = company.values || {};
          contact.companyName = companyValues.name || undefined;
          contact.companyDomain = companyValues.domain || personValues.company_domain;
          contact.companyIndustry = companyValues.industry || undefined;
          contact.companySize = companyValues.size || undefined;
        }
      }

      // Get deals
      const deals = await this.getDealsForPerson(person.id);
      if (deals.length > 0) {
        contact.deals = deals.map(deal => ({
          name: deal.values.name || 'Unnamed Deal',
          stage: deal.values.stage || undefined,
          value: deal.values.value || undefined,
          lastActivity: deal.values.last_activity || undefined
        }));
      }

      // Get interaction history
      const interactions = await this.getInteractionHistory(person.id);
      if (interactions.length > 0) {
        const latest = interactions[0];
        contact.lastInteraction = {
          type: latest.type || 'note',
          date: latest.values.created_at || '',
          summary: latest.values.content || latest.values.title || undefined
        };

        contact.notes = interactions
          .filter(i => i.values.content)
          .map(i => i.values.content)
          .slice(0, 5); // Limit to 5 most recent notes
      }

      // Determine enrichment level
      if (contact.name && contact.companyName && contact.deals && contact.deals.length > 0) {
        contact.enrichmentLevel = 'full';
      } else if (contact.name || contact.companyName) {
        contact.enrichmentLevel = 'partial';
      }

      console.log(`Contact enriched: ${contact.enrichmentLevel} level for ${email}`);
      return contact;

    } catch (error) {
      console.warn(`Contact enrichment failed for ${email}:`, error);
      return {
        email,
        enrichmentLevel: 'none'
      };
    }
  }

  summarizeForPrompt(contact: EnrichedContact): string {
    if (contact.enrichmentLevel === 'none') {
      return `Recipient: ${contact.email}. No CRM data available. Draft should be cautious and generic until we know more about this person.`;
    }

    const parts: string[] = [`Recipient: ${contact.email}`];

    // Add name and title
    if (contact.name) {
      let nameAndTitle = contact.name;
      if (contact.title) {
        nameAndTitle += `, ${contact.title}`;
      }
      parts[0] = `Recipient: ${nameAndTitle}`;
    }

    // Add company info
    if (contact.companyName) {
      let companyInfo = `at ${contact.companyName}`;
      if (contact.companyIndustry) {
        companyInfo += ` (${contact.companyIndustry}`;
        if (contact.companySize) {
          companyInfo += `, ${contact.companySize} employees`;
        }
        companyInfo += ')';
      }
      parts[0] += ` ${companyInfo}`;
    }

    // Add deal information
    if (contact.deals && contact.deals.length > 0) {
      const primaryDeal = contact.deals[0];
      let dealInfo = `Active deal: '${primaryDeal.name}'`;
      if (primaryDeal.stage) {
        dealInfo += ` in ${primaryDeal.stage} stage`;
      }
      if (primaryDeal.value) {
        dealInfo += `, valued at $${primaryDeal.value.toLocaleString()}`;
      }
      parts.push(dealInfo);
    }

    // Add last interaction
    if (contact.lastInteraction) {
      const interaction = contact.lastInteraction;
      let interactionInfo = `Last interaction: ${interaction.type}`;
      if (interaction.date) {
        const date = new Date(interaction.date).toLocaleDateString();
        interactionInfo += ` on ${date}`;
      }
      if (interaction.summary) {
        interactionInfo += ` - ${interaction.summary}`;
      }
      parts.push(interactionInfo);
    }

    // Add notes
    if (contact.notes && contact.notes.length > 0) {
      const notesPreview = contact.notes[0];
      if (notesPreview.length > 200) {
        parts.push(`Notes: ${notesPreview.substring(0, 200)}...`);
      } else {
        parts.push(`Notes: ${notesPreview}`);
      }
    }

    return parts.join('. ') + '.';
  }
}