import { normalizeUrl } from '../background/normalizer';

// Map to store DOM elements by their normalized URL
export const linkNodeMap = new Map<string, HTMLAnchorElement[]>();

// Prevent re-processing the exact same DOM node multiple times
const processedNodes = new WeakSet<HTMLAnchorElement>();

export interface ExtractedNode {
  node: HTMLAnchorElement;
  normalizedUrl: string;
}

export function extractLinks(rootNode: Document | Element = document): ExtractedNode[] {
  const anchors = rootNode.querySelectorAll('a[href]');
  const newLinks: ExtractedNode[] = [];

  anchors.forEach((element) => {
    const a = element as HTMLAnchorElement;
    
    // Deduplicate DOM nodes immediately
    if (processedNodes.has(a)) return;
    processedNodes.add(a);

    const rawHref = a.href; 
    const normalized = normalizeUrl(rawHref);
    if (!normalized) return; 

    // Maintain stable DOM node reference mapping
    if (!linkNodeMap.has(normalized)) {
      linkNodeMap.set(normalized, []);
    }
    const mappedNodes = linkNodeMap.get(normalized)!;
    if (!mappedNodes.includes(a)) {
        mappedNodes.push(a);
    }

    newLinks.push({
      node: a,
      normalizedUrl: normalized
    });
  });

  return newLinks;
}
