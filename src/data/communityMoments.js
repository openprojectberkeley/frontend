/*
 * The moments that come up past the Community panel at the end of the hero.
 *
 * Scene five is the community panel being carried up and off the top of the
 * screen while these rise after it from the bottom: a strip of club life,
 * scattered across the screen and travelling at slightly different rates, so
 * what goes past reads as a place with depth rather than a column of tiles on
 * a conveyor.
 *
 * Each entry is where one card starts, how near it is and what it says. The
 * order they arrive in is set by the staggers and z below, not by the order of
 * the array - see the end of this note for how the two are kept in step.
 *
 * The units are the ones the scene itself is tuned in:
 *
 *   stagger  where the card's top edge waits before the travel starts, in vh
 *            from the top of the screen. Anything over 100 is below the fold
 *            and out of shot; 105 is just under the edge, 200 is a screen
 *            further down. The travel starts with the community panel still
 *            below the fold, and the panel is in the middle of the screen at
 *            about 0.7 screens of travel, so the first card is set to come
 *            in just after that.
 *   lane     where it sits across the screen, 0 to 100: how far along the
 *            room left once a gutter either side and the card's own width
 *            are taken out. 0 is against the left gutter, 100 the right, 50
 *            is centred - so no lane ever puts a card on the window's edge,
 *            whatever its z.
 *   z        how near it is. The same number is its size and its share of the
 *            travel: 1 is life size and rises with the community panel, above
 *            1 is the near distance - larger, and overtaking the panel - and
 *            below 1 is farther off, smaller, and left behind by it. A higher
 *            z also paints in front, whatever order the cards arrive in. The
 *            strip runs from about 0.55 to 1.3: this is depth, not a race,
 *            and past that a near card has crossed the screen before a far
 *            one has got going. And keep cards that share a lane from catching each
 *            other up - a later card in the same lane should not be much
 *            nearer (faster) than the one ahead of it.
 *
 * A moment can be a clip instead of a photograph. Give it `video` in place of
 * `image`, and a `poster` with it: the poster is the card until the clip is
 * near enough to the screen to be worth fetching, and it stays the card on a
 * connection too slow to have got the clip there in time. They play muted and
 * on a loop, nothing is downloaded until the card approaches, and a clip that
 * has gone past stops again rather than decoding behind the rest of the scene
 * for the remainder of the timeline.
 *
 * They have to be H.264 in an .mp4, which is the one combination every browser
 * will play. Not the .mov off the camera: Firefox will not open a QuickTime
 * container at all, and an iPhone clip is usually HEVC inside it, which only
 * Safari and a Chrome with a hardware decoder behind it will touch. The
 * originals are kept in videos/ as the masters and are not imported from here;
 * the .mp4 beside each one is what ships, 960px wide with the audio dropped,
 * which is also what takes 167MB of source down to about 14MB of page weight.
 * To add another:
 *
 *   ffmpeg -i clip.MOV -an -vf scale=960:-2 -c:v libx264 -profile:v high \
 *     -pix_fmt yuv420p -crf 27 -movflags +faststart clip.mp4
 *   ffmpeg -ss 0.5 -i clip.MOV -frames:v 1 -vf scale=640:-2 -q:v 4 \
 *     clip-poster.jpg
 *
 * The travel moves at the page's own rate - one screen of height per screen
 * of scrolling at z 1 - and comes to rest at playhead 7.6 + WHERE_SPAN; see ImmersiveHero.
 * A card's top is at `stagger - 100 * travel * z` vh once the frame has gone
 * `travel` screens. The cards start breaking up at about 3.65 screens in, so
 * the last of them should have come in by about 2.95, leaving it time to be
 * seen whole.
 *
 * The strip plays in date order, oldest first. The pictures are listed by
 * `date`, and the slots - stagger, lane, z - are listed by when each one comes
 * into shot, which is `(stagger - 100) / z` (the travel it takes to bring the
 * card's top edge to the bottom of the screen), smallest first. So the two
 * halves of each line are paired up in order, and adding a picture means
 * adding a slot too and re-pairing the lines after it, or it lands out of
 * turn. `date` is what the badge in the card's corner shows; the caption is
 * only the words under the cursor and carries no date of its own.
 *
 * The lanes wander between the left, the middle and the right rather than
 * alternating, and the near cards are spread through the whole of the strip
 * rather than bunched at its start, so the last of it does not shrink away. These were laid out with a small simulation of the rectangles
 * on a 1440 by 900 screen, so that no two cards cover much of each other at
 * any point of the travel; a nearer card placed behind a farther one in the
 * same lane will run into it from behind, so check any new slot the same way
 * or by eye. The
 * commented-out entries below were laid out for the old sideways strip and
 * need new slots before they come back.
 */

import retreat_9_28_24 from '../images/community/thumb/retreat_9-28-24.webp';
import retreat_9_28_24_1 from '../images/community/thumb/retreat_9-28-24_1.webp';
import retreat_2_27_25 from '../images/community/thumb/retreat_2-27-25.webp';
import chessblitz_sf_5_4_25 from '../images/community/thumb/chessblitz_sf_5-4-25.webp';
import retreat_9_27_25 from '../images/community/thumb/retreat_9-27-25.webp';
import retreat_9_27_25_1 from '../images/community/thumb/retreat_9-27-25_1.webp';
import retreat_9_27_25_2 from '../images/community/thumb/retreat_9-27-25_2.webp';
import retreat_9_27_25_3 from '../images/community/thumb/retreat_9-27-25_3.webp';
import retreat_9_27_25_4 from '../images/community/thumb/retreat_9-27-25_4.webp';
import chessblitz_taco_bell_11_9_25 from '../images/community/thumb/chessblitz_taco_bell_11-9-25.webp';
import banquet_12_8_25_1 from '../images/community/thumb/banquet_12-8-25_1.webp';
import banquet_12_8_25_2 from '../images/community/thumb/banquet_12-8-25_2.webp';
import chessblitz_arcade_12_11_25 from '../images/community/thumb/chessblitz_arcade_12-11-25.webp';
import retreat_2_21_26 from '../images/community/thumb/retreat_2-21-26.webp';
import retreat_2_21_26_1 from '../images/community/thumb/retreat_2-21-26_1.webp';
import big_little_3_2_26 from '../images/community/thumb/big_little_3-2-26.webp';
import big_little_3_2_26_1 from '../images/community/thumb/big_little_3-2-26_1.webp';
import big_little_3_4_26 from '../images/community/thumb/big_little_3-4-26.webp';
import exec_social_3_15_26_1 from '../images/community/thumb/exec_social_3-15-26_1.webp';
import movie_night_4_10_26 from '../images/community/thumb/movie_night_4-10-26.webp';
import movie_night_4_10_26_1 from '../images/community/thumb/movie_night_4-10-26_1.webp';
import bday_4_11_26 from '../images/community/thumb/bday_4-11-26.webp';
import bday_4_11_26_1 from '../images/community/thumb/bday_4-11-26_1.webp';
import squid_game_4_17_26 from '../images/community/thumb/squid_game_4-17-26.webp';
import squid_game_4_17_26_1 from '../images/community/thumb/squid_game_4-17-26_1.webp';
import rockettes_sf_5_2_26 from '../images/community/thumb/rockettes_sf_5-2-26.webp';
import banquet_5_5_26 from '../images/community/thumb/banquet_5-5-26.webp';
import banquet_5_5_26_1 from '../images/community/thumb/banquet_5-5-26_1.webp';
import banquet_5_5_26_2 from '../images/community/thumb/banquet_5-5-26_2.webp';
import banquet_5_5_26_3 from '../images/community/thumb/banquet_5-5-26_3.webp';
import banquet_5_5_26_4 from '../images/community/thumb/banquet_5-5-26_4.webp';
import banquet_5_5_26_5 from '../images/community/thumb/banquet_5-5-26_5.webp';
import banquet_5_5_26_6 from '../images/community/thumb/banquet_5-5-26_6.webp';
import retreat_9_26_26 from '../images/community/thumb/retreat_9-26-26.webp';
import retreat_9_26_26_1 from '../images/community/thumb/retreat_9-26-26_1.webp';
import retreat_9_26_26_2 from '../images/community/thumb/retreat_9-26-26_2.webp';
import retreat_9_26_26_3 from '../images/community/thumb/retreat_9-26-26_3.webp';
import retreat_9_26_26_4 from '../images/community/thumb/retreat_9-26-26_4.webp';
import retreat_9_26_26_5 from '../images/community/thumb/retreat_9-26-26_5.webp';
import midsems_fa26_10_15_26 from '../images/community/thumb/midsems_fa26_10-15-26.webp';
import midsems_fa26_10_15_26_1 from '../images/community/thumb/midsems_fa26_10-15-26_1.webp';
import big_little_10_17_26 from '../images/community/thumb/big_little_10-17-26.webp';
import big_little_10_17_26_1 from '../images/community/thumb/big_little_10-17-26_1.webp';
import big_little_10_17_26_2 from '../images/community/thumb/big_little_10-17-26_2.webp';
import big_little_10_17_26_3 from '../images/community/thumb/big_little_10-17-26_3.webp';
import ibm_speaker_panel_10_20_26 from '../images/community/thumb/ibm_speaker_panel_10-20-26.webp';

import big_little_3_1_26 from '../images/community/videos/big_little_3-1-26.mp4';
import big_little_3_1_26_poster from '../images/community/videos/big_little_3-1-26-poster.jpg';
import exec_social_3_15_26 from '../images/community/videos/exec_social_3-15-26.mp4';
import exec_social_3_15_26_poster from '../images/community/videos/exec_social_3-15-26-poster.jpg';
import squid_game_4_17_26_2 from '../images/community/videos/squid_game_4-17-26_2.mp4';
import squid_game_4_17_26_2_poster from '../images/community/videos/squid_game_4-17-26_2-poster.jpg';
import rockettes_sf_5_2_26_1 from '../images/community/videos/rockettes_sf_5-2-26_1.mp4';
import rockettes_sf_5_2_26_1_poster from '../images/community/videos/rockettes_sf_5-2-26_1-poster.jpg';
import exec_social_5_4_26_1 from '../images/community/videos/exec_social_5-4-26_1.mp4';
import exec_social_5_4_26_1_poster from '../images/community/videos/exec_social_5-4-26_1-poster.jpg';

export const communityMoments = [
  { image: retreat_9_28_24, date: '9-28-24', caption: 'retreat fa24', stagger: 162, lane: 44, z: 1.03 },
  { image: retreat_9_28_24_1, date: '9-28-24', caption: 'retreat fa24', stagger: 156, lane: 0, z: 0.92 },
  { image: retreat_2_27_25, date: '2-27-25', caption: 'retreat sp25', stagger: 166, lane: 94, z: 0.88 },
  { image: chessblitz_sf_5_4_25, date: '5-4-25', caption: 'chessblitz sf sp25', stagger: 192, lane: 4, z: 0.92 },
  // { image: retreat_9_27_25, date: '9-27-25', caption: 'retreat fa25', stagger: 120, lane: 16, z: 0.86 },
  { image: retreat_9_27_25_1, date: '9-27-25', caption: 'retreat fa25, bodega bay', stagger: 238, lane: 48, z: 1.25 },
  // { image: retreat_9_27_25_2, date: '9-27-25', caption: 'retreat fa25, bodega bay', stagger: 135, lane: 65, z: 0.86 },
  // { image: retreat_9_27_25_3, date: '9-27-25', caption: 'retreat fa25, bodega bay', stagger: 128, lane: 15, z: 0.68 },
  // { image: retreat_9_27_25_4, date: '9-27-25', caption: 'retreat fa25, bodega bay', stagger: 155, lane: 30, z: 1.04 },
  // { image: chessblitz_taco_bell_11_9_25, date: '11-9-25', caption: 'chessblitz taco bell pacifica', stagger: 145, lane: 42, z: 0.76 },
  { image: banquet_12_8_25_2, date: '12-8-25', caption: 'yacht banquet fa25', stagger: 183, lane: 0, z: 0.61 },
  { image: banquet_12_8_25_1, date: '12-8-25', caption: 'yacht banquet fa25', stagger: 282, lane: 81, z: 1.24 },
  // { image: chessblitz_arcade_12_11_25, date: '12-11-25', caption: 'chessblitz dave n busters', stagger: 201, lane: 22, z: 1.08 },
  { image: retreat_2_21_26, date: '2-21-26', caption: 'retreat sp26', stagger: 257, lane: 33, z: 1.01 },
  // { image: retreat_2_21_26_1, date: '2-21-26', caption: 'retreat sp26', stagger: 204, lane: 9, z: 0.94 },
  // { video: big_little_3_1_26, poster: big_little_3_1_26_poster, date: '3-1-26', caption: 'big/little reveal sp26', stagger: 190, lane: 46, z: 0.8 },
  // { image: big_little_3_2_26, date: '3-1-26', caption: 'big/little reveal sp26', stagger: 195, lane: 20, z: 0.72 },
  { image: big_little_3_2_26_1, date: '3-1-26', caption: 'big/little reveal sp26', stagger: 329, lane: 94, z: 1.27 },
  // { image: big_little_3_4_26, date: '3-1-26', caption: 'big/little reveal sp26', stagger: 190, lane: 70, z: 0.6 },
  // { video: exec_social_3_15_26, poster: exec_social_3_15_26_poster, date: '3-15-26', caption: 'trampoline park social', stagger: 255, lane: 55, z: 1 },
  // { image: exec_social_3_15_26_1, date: '3-15-26', caption: 'trampoline park social', stagger: 234, lane: 6, z: 0.82 },
  // { image: movie_night_4_10_26, date: '4-10-26', caption: 'rio movie night', stagger: 240, lane: 42, z: 0.84 },
  // { image: movie_night_4_10_26_1, date: '4-10-26', caption: 'rio movie night', stagger: 203, lane: 10, z: 0.6 },
  // { image: bday_4_11_26, date: '4-11-26', caption: 'happy 22', stagger: 220, lane: 58, z: 0.68 },
  // { image: bday_4_11_26_1, date: '4-11-26', caption: 'jaguar karaoke', stagger: 313, lane: 12, z: 1.1 },
  // { image: squid_game_4_17_26, date: '4-17-26', caption: 'squid game social', stagger: 280, lane: 65, z: 0.86 },
  // { image: squid_game_4_17_26_1, date: '4-17-26', caption: 'squid game social', stagger: 292, lane: 23, z: 0.9 },
  // { video: squid_game_4_17_26_2, poster: squid_game_4_17_26_2_poster, date: '4-17-26', caption: 'squid game social', stagger: 265, lane: 5, z: 0.74 },
  { image: rockettes_sf_5_2_26, date: '5-2-26', caption: 'sf scavenger hunt', stagger: 295, lane: 33, z: 0.9 },
  // { video: rockettes_sf_5_2_26_1, poster: rockettes_sf_5_2_26_1_poster, date: '5-2-26', caption: 'rockettes sf scavenger hunt', stagger: 284, lane: 35, z: 0.76 },
  { image: midsems_fa26_10_15_26, date: '10-15-26', caption: 'midsems fa26', stagger: 258, lane: 100, z: 0.72 },
  // { image: banquet_5_5_26, date: '5-5-26', caption: 'banquet sp26', stagger: 285, lane: 20, z: 0.7 },
  { image: banquet_5_5_26_1, date: '5-5-26', caption: 'banquet sp26', stagger: 341, lane: 72, z: 1.06 },
  // { image: banquet_5_5_26_2, date: '5-5-26', caption: 'banquet sp26', stagger: 430, lane: 46, z: 1.16 },
  // { image: banquet_5_5_26_3, date: '5-5-26', caption: 'banquet fa26, chessblitz', stagger: 353, lane: 50, z: 0.86 },
  // { image: banquet_5_5_26_4, date: '5-5-26', caption: 'banquet sp26', stagger: 370, lane: 8, z: 0.9 },
  { image: banquet_5_5_26_5, date: '5-5-26', caption: 'banquet sp26', stagger: 310, lane: 0, z: 0.87 },
  // { image: banquet_5_5_26_6, date: '5-5-26', caption: 'banquet sp26', stagger: 330, lane: 42, z: 0.74 },
  { image: retreat_9_26_26, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 240, lane: 100, z: 0.55 },
  // { image: retreat_9_26_26_1, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 432, lane: 14, z: 1.02 },
  // { image: retreat_9_26_26_2, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 417, lane: 28, z: 0.92 },
  // { image: retreat_9_26_26_3, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 395, lane: 50, z: 0.81 },
  { image: retreat_9_26_26_4, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 421, lane: 49, z: 1.17 },
  // { image: retreat_9_26_26_5, date: '9-26-26', caption: 'yosemite retreat fa26', stagger: 512, lane: 10, z: 1.1 },
  { image: big_little_10_17_26, date: '10-17-26', caption: 'big/little reveal fa26', stagger: 302, lane: 81, z: 0.71 },
  // { image: big_little_10_17_26_1, date: '10-17-26', caption: 'big/little reveal fa26', stagger: 475, lane: 33, z: 0.96 },
  // { image: big_little_10_17_26_2, date: '10-17-26', caption: 'big/little reveal fa26', stagger: 440, lane: 52, z: 0.84 },
  // { image: big_little_10_17_26_3, date: '10-17-26', caption: 'big/little reveal fa26', stagger: 385, lane: 16, z: 0.7 },
  { image: ibm_speaker_panel_10_20_26, date: '10-20-26', caption: 'ibm speaker panel fa26', stagger: 413, lane: 0, z: 1.07 },
];
//Verity Verity Verity Verity Verity Verity Verify my verity or is it just verity, does peter bring clarity? Im unsure, the world is a dark and unusual place but then i discovered verity and it all became a little bit brighter
