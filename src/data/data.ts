import type { IconName } from '@/components/ui/Icon';

/**
 * Every category and tool on the site. Routes, navigation, the home page and
 * each category page are built from this list.
 *
 * To add a tool: add an entry to a category's `tools`, then register its page
 * component under the same `id` in TOOL_PAGES (src/routes.tsx).
 * To add a category: add an entry to `categories`.
 */

export const site = {
  name: 'Local Tools',
  icon: 'grid' as IconName,
  heading: 'Local Tools',
  subheading:
    'Handy tools that run in your browser. Your files stay on your devices: no uploads, no accounts.',
  pageDesc:
    'Free browser tools that keep your data on your devices: send files between devices, private video calls and more. No uploads, no accounts.'
};

export interface ToolInput {
  /** Unique across all categories. Key of the tool's page in TOOL_PAGES. */
  id: string;
  /** URL segment under the category: /<category>/<slug>. */
  slug: string;
  name: string;
  icon: IconName;
  /** One line shown on the tool card. */
  desc: string;
  /** SEO title (the site name is appended). */
  pageTitle: string;
  pageDesc: string;
  keywords: string[];
}

export interface CategoryInput {
  /** Also the URL: /<id>. */
  id: string;
  title: string;
  icon: IconName;
  pageTitle: string;
  pageDesc: string;
  heading: string;
  subheading: string;
  /** Short highlighted note under the subheading. */
  note?: string;
  /** How the category's tools work, shown on its page. */
  steps?: { title: string; text: string }[];
  tools: ToolInput[];
}

export interface Tool extends ToolInput {
  categoryId: string;
}

export interface ToolCategory extends Omit<CategoryInput, 'tools'> {
  tools: Tool[];
}

const CATEGORIES: CategoryInput[] = [
  {
    id: 'share',
    title: 'Share Tools',
    icon: 'share',
    pageTitle: 'Share Tools - Send Files, Chat and Video Call Between Devices',
    pageDesc:
      'Send files and text to another device and make private video calls, peer to peer over WebRTC and end-to-end encrypted. No uploads, no accounts.',
    heading: 'Share Tools',
    subheading:
      'Send files and make video calls straight between your devices: peer to peer, end-to-end encrypted, never stored on a server.',
    note: 'Needs an internet connection to find nearby devices',
    steps: [
      {
        title: 'Open on both devices',
        text: 'Open the same tool on two devices on the same Wi-Fi. They find each other on their own.'
      },
      {
        title: 'Pick a device',
        text: 'Choose the other device to send it files, chat or call. It asks before accepting anything.'
      },
      {
        title: 'Different network?',
        text: 'Use "Pair a device": show a code on one device and type it on the other, or open the link.'
      }
    ],
    tools: [
      {
        id: 'send',
        slug: 'send',
        name: 'Send',
        icon: 'send',
        desc: 'Send files and text to another device',
        pageTitle: 'Send Files Between Devices - Peer to Peer, No Upload',
        pageDesc:
          'Send files and text from one device to another. Data goes straight from device to device over WebRTC, end-to-end encrypted: no uploads, no accounts.',
        keywords: ['send files', 'file transfer', 'webrtc', 'peer to peer', 'p2p']
      },
      {
        id: 'chat',
        slug: 'chat',
        name: 'Chat',
        icon: 'chat',
        desc: 'Chat with another device and share files in the conversation',
        pageTitle: 'Private Chat Between Devices - Messages and Files, No Server',
        pageDesc:
          'Chat with a nearby device and drop files into the conversation. Messages and files go straight between the two devices over WebRTC, end-to-end encrypted.',
        keywords: ['chat', 'messages', 'file sharing', 'webrtc', 'peer to peer']
      },
      {
        id: 'call',
        slug: 'call',
        name: 'Video Call',
        icon: 'video',
        desc: 'Video call another device, one to one',
        pageTitle: 'Private Video Call Between Two Devices - No Account',
        pageDesc:
          'Start a one-to-one video call with another device. Audio and video go straight between the two devices over WebRTC, end-to-end encrypted.',
        keywords: ['video call', 'webrtc', 'peer to peer', 'screen share', 'private call']
      }
    ]
  },
  {
    id: 'calculators',
    title: 'Calculators',
    icon: 'calculator',
    pageTitle: 'Financial Calculators - SIP, Lumpsum, FD, Compound Interest and EMI',
    pageDesc:
      'Free SIP, step-up SIP, lumpsum, goal, FD, compound interest and loan EMI calculators with year-by-year charts and tables. Runs in your browser: nothing is sent anywhere.',
    heading: 'Calculators',
    subheading:
      'Plan investments and loans: see what a SIP grows to, how interest compounds, and what a loan really costs.',
    tools: [
      {
        id: 'sip',
        slug: 'sip',
        name: 'SIP Calculator',
        icon: 'chartUp',
        desc: 'What a monthly investment grows to',
        pageTitle: 'SIP Calculator - Mutual Fund SIP Returns, Year by Year',
        pageDesc:
          'Calculate the future value of a monthly SIP: total invested, estimated returns and a year-by-year chart and table.',
        keywords: ['sip calculator', 'mutual fund', 'sip returns', 'systematic investment plan']
      },
      {
        id: 'step-up-sip',
        slug: 'step-up-sip',
        name: 'Step-up SIP',
        icon: 'trendUp',
        desc: 'A SIP that grows by a set percentage every year',
        pageTitle: 'Step-up SIP Calculator - SIP With Yearly Increase',
        pageDesc:
          'Calculate the future value of a SIP whose monthly amount rises every year, with a year-by-year chart and table.',
        keywords: ['step up sip', 'top up sip', 'sip with annual increase', 'mutual fund']
      },
      {
        id: 'lumpsum',
        slug: 'lumpsum',
        name: 'Lumpsum Calculator',
        icon: 'coins',
        desc: 'What a one-time investment grows to',
        pageTitle: 'Lumpsum Calculator - One-Time Investment Returns',
        pageDesc:
          'Calculate the future value of a one-time investment at an expected yearly return, with a year-by-year breakdown.',
        keywords: ['lumpsum calculator', 'one time investment', 'mutual fund returns', 'cagr']
      },
      {
        id: 'goal-planner',
        slug: 'goal-planner',
        name: 'Goal Planner',
        icon: 'target',
        desc: 'Monthly SIP needed to reach a target amount',
        pageTitle: 'Goal Planner - Monthly SIP Needed for Your Target',
        pageDesc:
          'Find the monthly SIP needed to reach a goal amount in a set number of years at an expected return.',
        keywords: ['goal planner', 'sip for goal', 'target amount', 'financial goal', 'reverse sip']
      },
      {
        id: 'compound-interest',
        slug: 'compound-interest',
        name: 'Compound Interest',
        icon: 'percent',
        desc: 'Grow a deposit with yearly, quarterly or monthly compounding',
        pageTitle: 'Compound Interest Calculator - Yearly, Quarterly, Monthly',
        pageDesc:
          'Calculate compound interest on a one-time deposit, compounded yearly, half-yearly, quarterly, monthly or daily, with a year-by-year breakdown.',
        keywords: ['compound interest calculator', 'interest', 'fd', 'fixed deposit', 'compounding']
      },
      {
        id: 'fd',
        slug: 'fd',
        name: 'FD Calculator',
        icon: 'piggyBank',
        desc: 'Maturity value of a fixed deposit',
        pageTitle: 'FD Calculator - Fixed Deposit Maturity and Interest',
        pageDesc:
          'Calculate the maturity value and interest of a fixed deposit, compounded quarterly as banks do, year by year.',
        keywords: [
          'fd calculator',
          'fixed deposit',
          'fd interest',
          'maturity value',
          'bank deposit'
        ]
      },
      {
        id: 'emi',
        slug: 'emi',
        name: 'EMI Calculator',
        icon: 'bank',
        desc: 'Monthly instalment and total interest of a loan',
        pageTitle: 'EMI Calculator - Home, Car and Personal Loan EMI',
        pageDesc:
          'Calculate the monthly EMI of a loan, the total interest and total payment, with a year-by-year amortization schedule.',
        keywords: ['emi calculator', 'loan emi', 'home loan', 'car loan', 'amortization']
      }
    ]
  },
  {
    id: 'messaging',
    title: 'Messaging',
    icon: 'chat',
    pageTitle: 'Messaging Tools - WhatsApp Without Saving the Number',
    pageDesc:
      'Message any phone number on WhatsApp without adding it to your contacts. Runs in your browser: nothing is sent anywhere but WhatsApp.',
    heading: 'Messaging',
    subheading: 'Start a conversation with a number without saving it to your contacts first.',
    tools: [
      {
        id: 'whatsapp',
        slug: 'whatsapp',
        name: 'WhatsApp Direct',
        icon: 'whatsapp',
        desc: 'Message a number on WhatsApp without saving it',
        pageTitle: 'WhatsApp Direct - Message Without Saving the Number',
        pageDesc:
          'Open a WhatsApp chat with any phone number without adding it to your contacts. Pick a country code, add an optional message and keep a list of recent chats in your browser.',
        keywords: [
          'whatsapp without saving number',
          'click to chat',
          'wa.me link',
          'whatsapp direct message',
          'whatsapp link generator'
        ]
      }
    ]
  }
];

export const categories: ToolCategory[] = CATEGORIES.map(({ tools, ...category }) => ({
  ...category,
  tools: tools.map((tool) => ({
    ...tool,
    categoryId: category.id
  }))
}));

export const allTools: Tool[] = categories.flatMap((category) => category.tools);

export function getCategory(id: string): ToolCategory {
  const category = categories.find((c) => c.id === id);
  if (!category) throw new Error(`Unknown category "${id}"`);
  return category;
}

export function getTool(id: string): Tool {
  const tool = allTools.find((t) => t.id === id);
  if (!tool) throw new Error(`Unknown tool "${id}"`);
  return tool;
}
