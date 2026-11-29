import { ClientSamples, DailyBars, IncomeRoutes, IncomeRules, IncomeSources } from "@/app/components/blog/AiIncomeBlocks";
import { AiVideoCosts, AiVideoKinds } from "@/app/components/blog/AiVideoBlocks";
import { AlgoTimeline, ShortsDiagnosis, ShortsFunnel } from "@/app/components/blog/AlgorithmBlocks";
import { AutomationMap, AutomationModels, AutomationRedFlags, AutomationSources } from "@/app/components/blog/AutomationBlocks";
import { FantasyIdeaList, FantasyLanes, PremiseFormula } from "@/app/components/blog/FantasyIdeaBlocks";
import { Callout, Figure, KeyTakeaways, Meme, Step, Steps, TextMeme, ToolEmbed } from "@/app/components/blog/ArticleBlocks";
import { FormatCosts, IdeaList, MotivationShape, NicheCard, TensionCurve } from "@/app/components/blog/IdeaBlocks";
import { CaseTest, SourceLadder } from "@/app/components/blog/CrimeBlocks";
import { CompetitorTable, CostTable, KlingGallery, ListSources, ModelCards, ModelTable, PickCards, PickChooser } from "@/app/components/blog/CompareBlocks";
import { FactLanes, FactRewrite } from "@/app/components/blog/FactsBlocks";
import { ChannelMath, CostPerVideo, EarningsSources, MillionViews } from "@/app/components/blog/FacelessEarningsBlocks";
import { FourQuestions, PassageTimes } from "@/app/components/blog/FaithBlocks";
import { ChannelBible, KidsTimeline, MadeForKidsSwitch, QualityCheck } from "@/app/components/blog/KidsBlocks";
import { CalcExample, CountryRpmChart, PoolSplit } from "@/app/components/blog/MoneyBlocks";
import { AiVerdicts, PolicyMap, UploadsTest } from "@/app/components/blog/PolicyBlocks";
import { CropMath, ParkourFormats, ParkourLayouts } from "@/app/components/blog/ParkourBlocks";
import { LengthRule, PayCompare } from "@/app/components/blog/PlatformBlocks";
import { HookAnatomy, HookExamples, HookFix, ShortBeats, WordBudget } from "@/app/components/blog/ShortsBlocks";
import { FormatTest, ShortsFormatGrid } from "@/app/components/blog/ShortsIdeasBlocks";
import { BenchmarkSpread, DenominatorSplit, EngagementGlance, FormatFlip, InteractionGuide, ReplyLift, SizeSplit } from "@/app/components/blog/EngagementBlocks";
import { MetadataLedger, PhraseTest, SearchSignals, SeoMyths } from "@/app/components/blog/SeoBlocks";
import { BioFormula, BioIdeas, BioRewrites, ProfileAnatomy } from "@/app/components/blog/BioBlocks";
import { ExportSettings, FrameMap, LengthBands, SpecSheet, SpecTimeline } from "@/app/components/blog/VideoSizeBlocks";
import { CtrRange, ThumbSizes, ThumbSpecs, ThumbTimeline, VerticalSwap } from "@/app/components/blog/ThumbnailBlocks";
import { FeedRules, ForYouTimeline, SignalGroups, SignalStrength, TikTokMyths, TikTokSources } from "@/app/components/blog/TikTokAlgorithmBlocks";
import { DayByDay, PostingStartTable, SlotTest, StudyMethods, WhereToLook } from "@/app/components/blog/PostingTimeBlocks";
import { TimeZoneShift } from "@/app/components/blog/PostingTimeZone";
import { StatBars, StatGrid, StatSources } from "@/app/components/blog/StatsBlocks";
import { StoryFormatTable, StoryIdeaList } from "@/app/components/blog/RedditIdeaBlocks";
import { StoryPipeline } from "@/app/components/blog/StoryPipeline";
import { CopyButton } from "@/app/components/niche/CopyButton";
import { ChatScript, ChatShapes, ChatTimer } from "@/app/components/blog/TextStoryBlocks";
import { BitTimeline, ObjectExamples } from "@/app/components/blog/TalkingObjectBlocks";
import { VideoLoop } from "@/app/components/blog/VideoLoop";
import { WyrBalance, WyrFixes, WyrGames, WyrJump, WyrList, WyrTests } from "@/app/components/blog/WouldYouRatherBlocks";
import { KeepOrScreen, ReframeChooser, ReframeMethods } from "@/app/components/blog/ReframeBlocks";
import { RetentionFixMap, RetentionGlance, RetentionShapes, RetentionSources } from "@/app/components/blog/RetentionBlocks";
import { ApplySteps, HoursMath, YppBasics, YppCounts, YppSources, YppTiers, YppTimeline } from "@/app/components/blog/YppBlocks";
import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { isValidElement } from "react";

// Required by @next/mdx (App Router). Maps Markdown elements to the blog's
// typography and registers the components posts can use by name. Base
// element styling lives in .cv-prose (globals.css).

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const components: MDXComponents = {
  h2: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
  h3: ({ children }) => <h3 id={slugify(textOf(children))}>{children}</h3>,
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link href={href}>{children}</Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ),
  // Code blocks (ffmpeg commands): long lines wrap instead of widening the page, with a copy button.
  pre: ({ children }) => {
    const text = isValidElement<{ children?: unknown }>(children) && typeof children.props.children === "string" ? children.props.children.trim() : "";
    return (
      <div className="relative rounded-lg border border-cv-border bg-cv-bg-surface">
        <pre className="m-0 whitespace-pre-wrap break-all p-4 pr-14 font-mono text-caption leading-relaxed text-cv-text-secondary">{children}</pre>
        {text ? <CopyButton text={text} label="Copy command" className="absolute right-3 top-3 bg-cv-bg-surface" /> : null}
      </div>
    );
  },
  table: ({ children }) => (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table>{children}</table>
    </div>
  ),
  AiVerdicts,
  AiVideoCosts,
  AiVideoKinds,
  BitTimeline,
  AlgoTimeline,
  BenchmarkSpread,
  BioFormula,
  BioIdeas,
  BioRewrites,
  CalcExample,
  ChannelMath,
  ClientSamples,
  CostPerVideo,
  DailyBars,
  IncomeRoutes,
  IncomeRules,
  IncomeSources,
  EarningsSources,
  MillionViews,
  Callout,
  CaseTest,
  CompetitorTable,
  CostTable,
  ChatScript,
  ChannelBible,
  ChatShapes,
  ChatTimer,
  CountryRpmChart,
  CtrRange,
  CropMath,
  DayByDay,
  DenominatorSplit,
  EngagementGlance,
  ExportSettings,
  FactLanes,
  FactRewrite,
  FeedRules,
  Figure,
  FormatCosts,
  FrameMap,
  FormatFlip,
  FormatTest,
  ForYouTimeline,
  FourQuestions,
  HookAnatomy,
  HookExamples,
  HookFix,
  IdeaList,
  InteractionGuide,
  KeyTakeaways,
  KlingGallery,
  KidsTimeline,
  LengthBands,
  LengthRule,
  ListSources,
  MadeForKidsSwitch,
  Meme,
  ModelCards,
  ModelTable,
  MetadataLedger,
  MotivationShape,
  ObjectExamples,
  NicheCard,
  RetentionFixMap,
  RetentionGlance,
  RetentionShapes,
  RetentionSources,
  AutomationMap,
  AutomationModels,
  AutomationRedFlags,
  AutomationSources,
  FantasyIdeaList,
  FantasyLanes,
  PremiseFormula,
  ParkourFormats,
  ParkourLayouts,
  PassageTimes,
  PayCompare,
  PhraseTest,
  PickCards,
  PickChooser,
  PolicyMap,
  PostingStartTable,
  ProfileAnatomy,
  PoolSplit,
  QualityCheck,
  ReplyLift,
  SearchSignals,
  SeoMyths,
  ShortBeats,
  ShortsDiagnosis,
  ShortsFormatGrid,
  ShortsFunnel,
  SignalGroups,
  SignalStrength,
  SlotTest,
  SizeSplit,
  SpecSheet,
  SpecTimeline,
  StatBars,
  StatGrid,
  StatSources,
  SourceLadder,
  Step,
  Steps,
  StoryFormatTable,
  StoryIdeaList,
  StoryPipeline,
  StudyMethods,
  TensionCurve,
  TextMeme,
  ThumbSizes,
  ThumbSpecs,
  ThumbTimeline,
  TikTokMyths,
  TikTokSources,
  TimeZoneShift,
  ToolEmbed,
  UploadsTest,
  VerticalSwap,
  VideoLoop,
  WyrBalance,
  WyrFixes,
  WyrGames,
  WyrJump,
  WyrList,
  WyrTests,
  ApplySteps,
  HoursMath,
  KeepOrScreen,
  ReframeChooser,
  ReframeMethods,
  YppBasics,
  YppCounts,
  YppSources,
  YppTiers,
  YppTimeline,
  WhereToLook,
  WordBudget,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
