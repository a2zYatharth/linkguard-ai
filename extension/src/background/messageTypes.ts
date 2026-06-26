import { VerdictState, LinkVerdict } from '../shared/types';

export enum MessageType {
  PAGE_INITIALIZED = "PAGE_INITIALIZED",
  VISIBLE_LINKS_BATCH = "VISIBLE_LINKS_BATCH",
  HOVER_PRIORITY = "HOVER_PRIORITY",
  CLICK_PRIORITY = "CLICK_PRIORITY",
  VERDICT_UPDATE = "VERDICT_UPDATE"
}

// Request and Response Types for Type Safety
export interface PageInitializedMsg {
  type: MessageType.PAGE_INITIALIZED;
  payload: {
    url: string;
    title: string;
  };
}

export interface VisibleLinksBatchMsg {
  type: MessageType.VISIBLE_LINKS_BATCH;
  payload: {
    urls: string[];
  };
}

export interface HoverPriorityMsg {
  type: MessageType.HOVER_PRIORITY;
  payload: {
    url: string;
  };
}

export interface ClickPriorityMsg {
  type: MessageType.CLICK_PRIORITY;
  payload: {
    url: string;
  };
}

export interface VerdictUpdateMsg {
  type: MessageType.VERDICT_UPDATE;
  payload: {
    verdicts: LinkVerdict[];
  };
}

export type ExtensionMessage =
  | PageInitializedMsg
  | VisibleLinksBatchMsg
  | HoverPriorityMsg
  | ClickPriorityMsg
  | VerdictUpdateMsg;
