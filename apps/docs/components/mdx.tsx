import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import type { MDXComponents } from 'mdx/types';
import { Yard } from './port';
import { Diagram } from './diagrams';
import { Pip } from './pip';
import { Table } from './table';
import { DocsMap, GraphModel, ProofChart, Quote } from './home';
import { CapsuleTimeline, Provenance, RankingPath, RelateNumbers, RouteChains, RouteLearning, WhatIf } from './relate-figures';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    table: Table,
    Step,
    Steps,
    Tab,
    Tabs,
    Accordion,
    Accordions,
    Yard,
    Diagram,
    Pip,
    GraphModel,
    ProofChart,
    Quote,
    DocsMap,
    RouteLearning,
    RankingPath,
    RouteChains,
    WhatIf,
    CapsuleTimeline,
    Provenance,
    RelateNumbers,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
