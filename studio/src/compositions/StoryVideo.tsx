import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {Blocky3DScene} from '../components/Blocky3DScene';
import {ClaymationScene} from '../components/ClaymationScene';
import {ComicMemeScene} from '../components/ComicMemeScene';
import {EvidenceBoardScene} from '../components/EvidenceBoardScene';
import {HistoryMapScene} from '../components/HistoryMapScene';
import {KidDoodleScene} from '../components/KidDoodleScene';
import {MangaBWScene} from '../components/MangaBWScene';
import {MotionExplainerScene} from '../components/MotionExplainerScene';
import {PixelRetroScene} from '../components/PixelRetroScene';
import {RealisticVideoScene} from '../components/RealisticVideoScene';
import {StickFigureScene} from '../components/StickFigureScene';
import {StickHorrorScene} from '../components/StickHorrorScene';
import {SubtitleBar} from '../components/SubtitleBar';
import {VHSAnalogScene} from '../components/VHSAnalogScene';
import {TextStyleProvider} from '../TextStyleContext';
import {EpisodeProps, THEME_PALETTES, ThemeId} from '../types';

export const StoryVideo: React.FC<EpisodeProps> = (props) => {
  const {fps, width, height} = useVideoConfig();
  const isVertical = height > width;
  const scenes = props.scenes || [];
  const showSubtitles = props.show_subtitles !== false;
  const episodeTheme: ThemeId = props.theme_id || 'mystery_25d';

  const bgColor =
    episodeTheme === 'kid_doodle'
      ? THEME_PALETTES.kid_doodle.background
      : episodeTheme === 'stick_figure'
        ? THEME_PALETTES.stick_figure.background
        : episodeTheme === 'stick_horror'
          ? THEME_PALETTES.stick_horror.background
          : episodeTheme === 'realistic_ai_video'
          ? THEME_PALETTES.realistic_ai_video.background
          : episodeTheme === 'manga_bw'
            ? THEME_PALETTES.manga_bw.background
            : episodeTheme === 'motion_explainer'
              ? THEME_PALETTES.motion_explainer.background
              : episodeTheme === 'comic_meme'
                ? THEME_PALETTES.comic_meme.background
                : episodeTheme === 'history_map'
                  ? THEME_PALETTES.history_map.background
                  : episodeTheme === 'blocky_3d'
                    ? THEME_PALETTES.blocky_3d.background
                    : episodeTheme === 'claymation_3d'
                      ? THEME_PALETTES.claymation_3d.background
                      : episodeTheme === 'pixel_retro'
                        ? THEME_PALETTES.pixel_retro.background
                        : episodeTheme === 'vhs_analog'
                          ? THEME_PALETTES.vhs_analog.background
                          : THEME_PALETTES.mystery_25d.background;

  let fallbackCursorFrames = 0;

  return (
    <TextStyleProvider value={props.text_style} lang={props.lang}>
      <div
        style={{
          flex: 1,
          width: '100%',
          height: '100%',
          backgroundColor: bgColor,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
      {props.audioSrc ? <Audio src={staticFile(props.audioSrc)} /> : null}

      {scenes.map((scene, idx) => {
        const startFrame =
          typeof scene.start_ms === 'number'
            ? Math.round((scene.start_ms / 1000) * fps)
            : fallbackCursorFrames;
        const durationFrames =
          typeof scene.duration_ms === 'number'
            ? Math.max(15, Math.round((scene.duration_ms / 1000) * fps))
            : 180;
        fallbackCursorFrames = startFrame + durationFrames;

        const sceneTheme: ThemeId = scene.scene_type || episodeTheme;

        return (
          <Sequence key={scene.id ?? idx} from={startFrame} durationInFrames={durationFrames}>
            {sceneTheme === 'kid_doodle' ? (
              <KidDoodleScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'stick_figure' ? (
              <StickFigureScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'stick_horror' ? (
              <StickHorrorScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'realistic_ai_video' ? (
              <RealisticVideoScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'manga_bw' ? (
              <MangaBWScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'motion_explainer' ? (
              <MotionExplainerScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'comic_meme' ? (
              <ComicMemeScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'history_map' ? (
              <HistoryMapScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'blocky_3d' ? (
              <Blocky3DScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'claymation_3d' ? (
              <ClaymationScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'pixel_retro' ? (
              <PixelRetroScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : sceneTheme === 'vhs_analog' ? (
              <VHSAnalogScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            ) : (
              <EvidenceBoardScene
                scene={scene}
                sceneIndex={idx}
                totalScenes={scenes.length}
                lang={props.lang}
                isVertical={isVertical}
                durationInFrames={durationFrames}
              />
            )}
          </Sequence>
        );
      })}

      <SubtitleBar
        subtitles={props.subtitles || []}
        lang={props.lang}
        isVertical={isVertical}
        showSubtitles={showSubtitles}
        themeId={episodeTheme}
      />
      </div>
    </TextStyleProvider>
  );
};
