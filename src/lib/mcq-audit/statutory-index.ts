/**
 * STRUCTURED STATUTORY SECTION INDEX (§7)
 *
 * Validates existence of cited sections/rules, headings, effective dates,
 * and known statutory facts for major India Post & DoPT provisions.
 */

export interface StatutoryProvision {
  actOrRule: string;
  sectionOrRule: string;
  heading: string;
  effectiveDate: string;
  keyFacts: string[];
  officialUrl: string;
}

export const STATUTORY_INDEX: StatutoryProvision[] = [
  {
    actOrRule: 'The Post Office Act, 2023 (Act No. 43 of 2023)',
    sectionOrRule: 'Section 3(2)',
    heading: 'Services to be provided by Post Office and regulations by Director General',
    effectiveDate: '2024-06-18',
    keyFacts: ['Director General of Postal Services may make regulations on services, charges, and fees'],
    officialUrl: 'https://www.indiacode.nic.in/bitstream/123456789/20064/1/A2023-43.pdf',
  },
  {
    actOrRule: 'The Post Office Act, 2023 (Act No. 43 of 2023)',
    sectionOrRule: 'Section 5',
    heading: 'Addresses and address identifiers',
    effectiveDate: '2024-06-18',
    keyFacts: ['Central Government may prescribe standards for addressing, address identifiers, and usage'],
    officialUrl: 'https://www.indiacode.nic.in/bitstream/123456789/20064/1/A2023-43.pdf',
  },
  {
    actOrRule: 'The Post Office Act, 2023 (Act No. 43 of 2023)',
    sectionOrRule: 'Section 16',
    heading: 'Repeal and savings',
    effectiveDate: '2024-06-18',
    keyFacts: ['Repeals the Indian Post Office Act, 1898'],
    officialUrl: 'https://www.indiacode.nic.in/bitstream/123456789/20064/1/A2023-43.pdf',
  },
  {
    actOrRule: 'CCS (Conduct) Rules, 1964',
    sectionOrRule: 'Rule 13(2) & Rule 13(3)',
    heading: 'Gifts — Reporting thresholds vs Prior Sanction',
    effectiveDate: '1964-11-30',
    keyFacts: [
      'Rule 13(2): Reporting gifts on weddings/anniversaries/funerals/religious functions from near relatives or personal friends without official dealings: Group A ₹25,000, Group B ₹15,000, Group C ₹7,500',
      'Rule 13(3): Prior sanction for other gifts exceeding prescribed thresholds',
    ],
    officialUrl: 'https://dopt.gov.in/static/uploads/2025/09/07f19634f2f041cbeb6fcbbe0cd3c588.pdf',
  },
  {
    actOrRule: 'CCS (CCA) Rules, 1965',
    sectionOrRule: 'Rule 10(6)',
    heading: 'Review of suspension within 90 days',
    effectiveDate: '1965-12-01',
    keyFacts: ['Suspension order must be reviewed before expiry of 90 days to remain valid'],
    officialUrl: 'https://dopt.gov.in',
  },
  {
    actOrRule: 'CCS (CCA) Rules, 1965',
    sectionOrRule: 'Rule 15(2)',
    heading: 'Action on inquiry report — Tentative reasons for disagreement',
    effectiveDate: '1965-12-01',
    keyFacts: ['Disciplinary Authority must record tentative reasons for disagreement and forward to Government servant for representation'],
    officialUrl: 'https://dopt.gov.in',
  },
  {
    actOrRule: 'Post Office Savings Account Scheme, 2019',
    sectionOrRule: 'Para 3 & Para 4',
    heading: 'Minimum balance (₹500) & Joint account holders (2 adults)',
    effectiveDate: '2019-12-12',
    keyFacts: [
      'Minimum balance ₹500 across POSA accounts (₹50 maintenance fee if below ₹500 at FY end)',
      'Joint A / Joint B savings account held by maximum 2 adults',
    ],
    officialUrl: 'https://www.indiapost.gov.in/home',
  },
  {
    actOrRule: 'Kisan Vikas Patra Scheme, 2019',
    sectionOrRule: 'Maturity / Doubling Period',
    heading: '115 months at 7.5% p.a. compounded annually',
    effectiveDate: '2024-01-01',
    keyFacts: ['Doubles in 115 months (9 years and 7 months) at 7.5% p.a.'],
    officialUrl: 'https://www.indiapost.gov.in/home',
  },
  {
    actOrRule: 'Mahila Samman Savings Certificate, 2023',
    sectionOrRule: 'Historical Window',
    heading: 'Account opening permitted up to 31.03.2025',
    effectiveDate: '2023-04-01',
    keyFacts: ['₹2 lakh max deposit, 2-year tenure, 7.5% p.a. quarterly; scheme window closed 31.03.2025'],
    officialUrl: 'https://www.indiapost.gov.in/home',
  },
  {
    actOrRule: 'Post Office Life Insurance Rules, 2011 (POLI Rules)',
    sectionOrRule: 'Rule 58',
    heading: 'Revival of lapsed PLI/RPLI policies',
    effectiveDate: '2011-04-28',
    keyFacts: [
      'Policy <3 years in force lapses after 6 months unpaid; ≥3 years in force lapses after 12 months unpaid',
      'Revivable up to 5 years from first unpaid premium with arrears, interest, and prescribed good-health/medical certificate',
    ],
    officialUrl: 'https://pli.indiapost.gov.in',
  },
];
