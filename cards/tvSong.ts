import settings from '../content/settings.json';

/**
 * The TV's theme song: its usual address (od.lk) is the main one. The backup is a copy on the
 * TV's own website (music/theme-song.mp3, put there by the "Fetch theme song" job in the
 * website's repository); the TV switches to it when the main one can't be reached. "Save for
 * offline" keeps the backup, and Chrome will play it with no internet.
 */
export const REMOTE_SONG: string = (settings as { themeSongUrl?: string }).themeSongUrl ?? '';
export const LOCAL_SONG: string = new URL('music/theme-song.mp3', window.location.href).href;
