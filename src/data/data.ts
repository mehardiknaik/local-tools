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
  href: string;
  categoryId: string;
}

export interface ToolCategory extends Omit<CategoryInput, 'tools'> {
  href: string;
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
  }
];

export const categories: ToolCategory[] = CATEGORIES.map(({ tools, ...category }) => ({
  ...category,
  href: `/${category.id}`,
  tools: tools.map((tool) => ({
    ...tool,
    categoryId: category.id,
    href: `/${category.id}/${tool.slug}`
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
