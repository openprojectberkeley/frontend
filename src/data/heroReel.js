/*
 * The clips behind the top of the home page when nobody is doing anything -
 * see IdleReel.
 *
 * Each one plays through once, start to finish, blurred and darkened, and
 * the next fades in over its last moment; the order is shuffled once a visit
 * and then goes round all of them. Nothing here is fetched until the reel
 * first wakes. Keep them short - a few seconds to a quarter of a minute - as
 * a long one holds the screen for its whole length.
 *
 *   video   an H.264 .mp4
 *   poster  shown while the clip loads
 *
 * They live in src/images/hero-reel, made the same way as the community
 * clips (see communityMoments.js). The camera originals are kept beside them
 * in masters/, which git ignores. To add one:
 *
 *   ffmpeg -i masters/clip.MOV -an -vf scale=960:-2 -c:v libx264 \
 *     -profile:v high -pix_fmt yuv420p -crf 27 -movflags +faststart clip.mp4
 *   ffmpeg -ss 0.5 -i masters/clip.MOV -frames:v 1 -vf scale=640:-2 -q:v 4 \
 *     clip-poster.jpg
 */

import retreat_old from '../images/hero-reel/retreat_old.mp4';
import retreat_old_poster from '../images/hero-reel/retreat_old-poster.jpg';
import retreat_sp25 from '../images/hero-reel/retreat_sp25.mp4';
import retreat_sp25_poster from '../images/hero-reel/retreat_sp25-poster.jpg';
import big_little_1 from '../images/hero-reel/big_little_1.mp4';
import big_little_1_poster from '../images/hero-reel/big_little_1-poster.jpg';
import big_little_2 from '../images/hero-reel/big_little_2.mp4';
import big_little_2_poster from '../images/hero-reel/big_little_2-poster.jpg';
import squid_game from '../images/hero-reel/squid_game.mp4';
import squid_game_poster from '../images/hero-reel/squid_game-poster.jpg';
import banquet_sp26 from '../images/hero-reel/banquet_sp26.mp4';
import banquet_sp26_poster from '../images/hero-reel/banquet_sp26-poster.jpg';
import retreat_fa26 from '../images/hero-reel/retreat_fa26.mp4';
import retreat_fa26_poster from '../images/hero-reel/retreat_fa26-poster.jpg';

export const heroReel = [
  { video: retreat_old, poster: retreat_old_poster },
  { video: retreat_sp25, poster: retreat_sp25_poster },
  { video: big_little_1, poster: big_little_1_poster },
  { video: big_little_2, poster: big_little_2_poster },
  { video: squid_game, poster: squid_game_poster },
  { video: banquet_sp26, poster: banquet_sp26_poster },
  { video: retreat_fa26, poster: retreat_fa26_poster },
];
