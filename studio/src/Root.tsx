import React from 'react';
import {Composition, Still} from 'remotion';
import './fonts';
import {CoverStill} from './compositions/CoverStill';
import {StoryVideo} from './compositions/StoryVideo';
import {EpisodeProps} from './types';

const DEFAULT_PROPS: EpisodeProps = {
  episode_id: 'ep_demo',
  theme_id: 'mystery_25d',
  lang: 'en',
  title: 'The Mystery Case',
  fps: 30,
  total_duration_ms: 48000,
  show_subtitles: true,
  cover: {
    title: 'THE UNSOLVED FILE',
    subtitle: 'Six clues. One missing hour.',
    topic_badge: 'CLASSIFIED MYSTERY',
  },
  scenes: [
    {
      id: 1,
      narration: 'Sample mystery scene.',
      visual_prompt: 'Dark investigator board',
      evidence_cutouts: [{image_id: 'ev_1', caption: 'Evidence A'}],
      camera_movement: 'zoom_slow_in',
      sfx_cue: 'impact_sub',
      on_screen_keyword: 'CASE OPENED',
      start_ms: 0,
      duration_ms: 5000,
    },
  ],
  subtitles: [],
};

const computeFrames = (props: Record<string, unknown>): number => {
  const typed = props as unknown as EpisodeProps;
  const fps = typed.fps || 30;
  const totalMs = typed.total_duration_ms || 48000;
  return Math.max(30, Math.ceil((totalMs / 1000) * fps));
};

const StoryVideoComp = StoryVideo as unknown as React.FC<Record<string, unknown>>;
const CoverStillComp = CoverStill as unknown as React.FC<Record<string, unknown>>;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="StoryVideo-16x9"
        component={StoryVideoComp}
        durationInFrames={1440}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
        calculateMetadata={({props}) => ({
          durationInFrames: computeFrames(props),
          fps: Number((props as unknown as EpisodeProps).fps || 30),
        })}
      />
      <Composition
        id="StoryVideo-9x16"
        component={StoryVideoComp}
        durationInFrames={1440}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
        calculateMetadata={({props}) => ({
          durationInFrames: computeFrames(props),
          fps: Number((props as unknown as EpisodeProps).fps || 30),
        })}
      />
      <Still
        id="Cover-16x9"
        component={CoverStillComp}
        width={1920}
        height={1080}
        defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
      />
      <Still
        id="Cover-9x16"
        component={CoverStillComp}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
      />
    </>
  );
};
