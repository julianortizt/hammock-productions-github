export const PLATFORM_OPTIONS: Array<{ value: string; label: string; group: 'Red social' | 'Música' }> = [
  { value: 'instagram', label: 'Instagram', group: 'Red social' },
  { value: 'tiktok', label: 'TikTok', group: 'Red social' },
  { value: 'youtube', label: 'YouTube', group: 'Red social' },
  { value: 'facebook', label: 'Facebook', group: 'Red social' },
  { value: 'x', label: 'X (Twitter)', group: 'Red social' },
  { value: 'threads', label: 'Threads', group: 'Red social' },
  { value: 'snapchat', label: 'Snapchat', group: 'Red social' },
  { value: 'linkedin', label: 'LinkedIn', group: 'Red social' },
  { value: 'twitch', label: 'Twitch', group: 'Red social' },
  { value: 'kick', label: 'Kick', group: 'Red social' },
  { value: 'pinterest', label: 'Pinterest', group: 'Red social' },
  { value: 'reddit', label: 'Reddit', group: 'Red social' },
  { value: 'discord', label: 'Discord', group: 'Red social' },
  { value: 'telegram', label: 'Telegram', group: 'Red social' },
  { value: 'whatsapp', label: 'WhatsApp', group: 'Red social' },
  { value: 'vimeo', label: 'Vimeo', group: 'Red social' },
  { value: 'bluesky', label: 'Bluesky', group: 'Red social' },
  { value: 'mastodon', label: 'Mastodon', group: 'Red social' },
  { value: 'spotify', label: 'Spotify', group: 'Música' },
  { value: 'apple_music', label: 'Apple Music', group: 'Música' },
  { value: 'amazon_music', label: 'Amazon Music', group: 'Música' },
  { value: 'youtube_music', label: 'YouTube Music', group: 'Música' },
  { value: 'deezer', label: 'Deezer', group: 'Música' },
  { value: 'tidal', label: 'TIDAL', group: 'Música' },
  { value: 'soundcloud', label: 'SoundCloud', group: 'Música' },
  { value: 'bandcamp', label: 'Bandcamp', group: 'Música' },
  { value: 'audiomack', label: 'Audiomack', group: 'Música' },
  { value: 'boomplay', label: 'Boomplay', group: 'Música' },
  { value: 'pandora', label: 'Pandora', group: 'Música' },
  { value: 'anghami', label: 'Anghami', group: 'Música' },
  { value: 'other', label: 'Otra', group: 'Red social' },
];

export const PLATFORM_VALUES = PLATFORM_OPTIONS.map((item) => item.value);

export function platformLabel(value: string): string {
  return PLATFORM_OPTIONS.find((item) => item.value === value)?.label ?? value;
}
