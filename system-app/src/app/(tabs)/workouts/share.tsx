import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  LoadingCard,
  Screen,
  SegmentedControl,
  Text,
  type ViewHandle,
} from '@/components/ui';
import {
  buildCardData,
  type CardBackground,
  type CardField,
  type CardShape,
  type CardTemplate,
} from '@/features/share/cardData';
import { choosePhoto, takePhoto, type PhotoResult } from '@/features/share/backgroundPhoto';
import { saveCard, shareCard, type ExportResult } from '@/features/share/exportCard';
import {
  DEFAULT_PHOTO_VIEW,
  ZOOM_STEP,
  clampView,
  fitView,
  zoomBy,
  type Photo,
  type PhotoView,
} from '@/features/share/photoFrame';
import { ShareCard } from '@/features/share/ShareCard';
import { usePhotoGestures } from '@/features/share/usePhotoGestures';
import { HISTORY_HREF } from '@/lib/routes';
import { showError, showSuccess } from '@/lib/toast';
import { useAuthStore } from '@/store/auth';
import { useSessionsStore } from '@/store/sessions';
import { useShareOptionsStore } from '@/store/shareOptions';
import { spacing, useTheme } from '@/theme';

const TEMPLATES: { value: CardTemplate; label: string }[] = [
  { value: 'summary', label: 'Summary' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'muscles', label: 'Muscles' },
];
const SHAPES: { value: CardShape; label: string }[] = [
  { value: 'story', label: 'Story 9:16' },
  { value: 'post', label: 'Post 4:5' },
  { value: 'square', label: 'Square' },
];
const BACKGROUNDS: { value: CardBackground; label: string }[] = [
  { value: 'photo', label: 'Photo' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'lime', label: 'Lime' },
];
const FIELDS: { field: CardField; label: string }[] = [
  { field: 'duration', label: 'Time' },
  { field: 'volume', label: 'Volume' },
  { field: 'sets', label: 'Sets' },
  { field: 'xp', label: 'XP earned' },
  { field: 'level', label: 'Level' },
  { field: 'streak', label: 'Streak' },
  { field: 'username', label: 'My username' },
];

/** Widest the preview gets, so it stays a preview on tablets and browsers. */
const MAX_PREVIEW = 340;
/** Narrowest the preview gets. The window can report a tiny width for a moment on first draw. */
const MIN_PREVIEW = 200;
/** A neutral backdrop for the transparent sticker, so its white text can be seen. */
const STICKER_BACKDROP = '#3A403B';

const WEB = Platform.OS === 'web';

export default function ShareWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const loaded = useSessionsStore((s) => s.loaded);
  const session = useSessionsStore((s) => s.sessions.find((x) => x.id === id));
  const waiting = useSessionsStore((s) => Boolean(id && s.pending[id]));
  const profile = useAuthStore((s) => s.profile);
  const options = useShareOptionsStore((s) => s.options);
  const setOption = useShareOptionsStore((s) => s.setOption);
  const setField = useShareOptionsStore((s) => s.setField);

  const cardRef = useRef<ViewHandle>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [photoView, setPhotoView] = useState<PhotoView>(DEFAULT_PHOTO_VIEW);
  const [adjusting, setAdjusting] = useState(false);
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);

  const previewWidth = Math.max(
    MIN_PREVIEW,
    Math.min(MAX_PREVIEW, windowWidth - 2 * spacing.screen),
  );
  const photoShown = options.background === 'photo' && !options.sticker && photo !== null;
  const editing = adjusting && photoShown;
  const gestures = usePhotoGestures({
    enabled: editing,
    photo,
    view: photoView,
    shape: options.shape,
    previewWidth,
    onChange: setPhotoView,
  });

  if (!session) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Share workout' }} />
        {loaded ? (
          <Card>
            <Text variant="heading">Workout not found</Text>
            <Text color="textSecondary">It may have been deleted.</Text>
            <Button title="Back to history" onPress={() => router.replace(HISTORY_HREF)} />
          </Card>
        ) : (
          <LoadingCard label="Loading your workout" lines={4} />
        )}
      </Screen>
    );
  }

  const data = buildCardData(session, profile, options, { waiting });
  const needsPhoto = options.background === 'photo' && !options.sticker && !photo;

  const report = (result: ExportResult, success?: string) => {
    if (result === 'done') {
      if (success) showSuccess(success);
    } else if (result === 'denied') {
      showError(
        'Cannot save the picture',
        'Allow photo access for System in your device settings, then try again.',
      );
    } else if (result === 'unavailable') {
      showError('Sharing is not available here', 'Try saving the picture instead.');
    } else {
      showError('Could not make the picture', 'Please try again.');
    }
  };

  const run = async (kind: 'share' | 'save') => {
    setBusy(kind);
    try {
      if (kind === 'share') {
        report(await shareCard(cardRef, options), WEB ? 'Picture downloaded' : undefined);
      } else {
        report(await saveCard(cardRef, options), 'Saved to your photos');
      }
    } finally {
      setBusy(null);
    }
  };

  const pick = async (source: () => Promise<PhotoResult>) => {
    const result = await source();
    if (result.status === 'ok') {
      setPhoto(result.photo);
      setPhotoView(DEFAULT_PHOTO_VIEW);
      setOption('background', 'photo');
    } else if (result.status === 'denied') {
      showError(
        'Camera is off',
        'Allow camera access for System in your device settings, or choose a photo instead.',
      );
    } else if (result.status === 'unavailable') {
      showError('Could not open your pictures', 'Choose a color background instead.');
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Share workout' }} />

      <View
        style={[
          styles.stage,
          options.sticker ? { backgroundColor: STICKER_BACKDROP } : null,
          { borderColor: editing ? colors.primary : colors.border },
        ]}
      >
        <View ref={cardRef} collapsable={false} testID="share-card" style={styles.card}>
          <ShareCard
            data={data}
            options={options}
            width={previewWidth}
            photo={photo}
            photoView={photoView}
            sex={profile?.sex ?? 'male'}
          />
        </View>
        {editing ? (
          <View
            {...gestures}
            accessibilityLabel="Photo position. Drag to move, pinch to zoom."
            style={[StyleSheet.absoluteFill, WEB ? styles.dragSurface : null]}
          />
        ) : null}
      </View>

      {needsPhoto ? (
        <Text color="textSecondary" accessibilityLiveRegion="polite">
          Pick a picture below to use it as the background. Until then the card uses the dark
          background.
        </Text>
      ) : null}

      {editing && photo ? (
        <Card>
          <Text variant="label">Move and zoom your photo</Text>
          <Text color="textSecondary">
            Drag the picture to move it. Pinch, or use the buttons, to zoom. What you see here is
            what gets shared.
          </Text>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                title="Zoom out"
                variant="secondary"
                onPress={() => setPhotoView(zoomBy(photo, photoView, 1 / ZOOM_STEP, options.shape))}
              />
            </View>
            <View style={styles.flex}>
              <Button
                title="Zoom in"
                variant="secondary"
                onPress={() => setPhotoView(zoomBy(photo, photoView, ZOOM_STEP, options.shape))}
              />
            </View>
          </View>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                title="Fit whole photo"
                variant="secondary"
                onPress={() => setPhotoView(fitView(photo, options.shape))}
              />
            </View>
            <View style={styles.flex}>
              <Button
                title="Fill the card"
                variant="secondary"
                onPress={() => setPhotoView(DEFAULT_PHOTO_VIEW)}
              />
            </View>
          </View>
          <Button title="Done" onPress={() => setAdjusting(false)} />
        </Card>
      ) : (
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              title={WEB ? 'Download picture' : 'Share'}
              loading={busy === 'share'}
              disabled={busy !== null}
              onPress={() => void run('share')}
            />
          </View>
          {WEB ? null : (
            <View style={styles.flex}>
              <Button
                title="Save to photos"
                variant="secondary"
                loading={busy === 'save'}
                disabled={busy !== null}
                onPress={() => void run('save')}
              />
            </View>
          )}
        </View>
      )}

      <Card>
        <SegmentedControl
          label="Layout"
          options={TEMPLATES}
          value={options.template}
          onChange={(value) => setOption('template', value)}
        />
        <SegmentedControl
          label="Shape"
          options={SHAPES}
          value={options.shape}
          onChange={(value) => {
            setOption('shape', value);
            // Keep the photo inside the new shape, so the next drag does not jump.
            if (photo) setPhotoView(clampView(photo, photoView, value));
          }}
        />
        <Checkbox
          checked={options.sticker}
          onChange={(checked) => setOption('sticker', checked)}
          accessibilityLabel="Transparent sticker, no background"
        >
          <Text>Transparent sticker (no background)</Text>
        </Checkbox>
        {options.sticker ? null : (
          <>
            <SegmentedControl
              label="Background"
              options={BACKGROUNDS}
              value={options.background}
              onChange={(value) => setOption('background', value)}
            />
            <View style={styles.actions}>
              <View style={styles.flex}>
                <Button
                  title="Take photo"
                  variant="secondary"
                  onPress={() => void pick(takePhoto)}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  title="Choose photo"
                  variant="secondary"
                  onPress={() => void pick(choosePhoto)}
                />
              </View>
            </View>
            {photoShown ? (
              <Button
                title="Move and zoom photo"
                variant="secondary"
                onPress={() => setAdjusting(true)}
              />
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <Text variant="eyebrow" color="textSecondary">
          Show on the card
        </Text>
        {FIELDS.map(({ field, label }) => (
          <Checkbox
            key={field}
            checked={options.show[field]}
            onChange={(checked) => setField(field, checked)}
            accessibilityLabel={`Show ${label}`}
          >
            <Text>{label}</Text>
          </Checkbox>
        ))}
        <Text variant="caption" color="textSecondary">
          The picture is made on your phone. Nothing is uploaded.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stage: {
    alignSelf: 'center',
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  card: { alignSelf: 'center' },
  // On the web a finger or mouse drag would otherwise scroll the page instead of moving the photo.
  dragSurface: { touchAction: 'none', cursor: 'grab' } as object,
  actions: { flexDirection: 'row', gap: spacing.sm },
});
