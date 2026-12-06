/*
 * DARKROOM PHOTOS
 * ---------------
 * One entry per film frame, in order (frame 1 first). 30 frames in total.
 *
 * Easiest way to add photos: open http://localhost:5500/site.html?edit and use "add photos"
 * (fills the empty frames in order), or open a frame and press "add a photo here".
 * The photos are locked with your password and saved in assets/photos/ as .bin files
 * (unreadable without the password), and this list updates itself.
 * Frames left empty ("") show a stand-in picture until you add the real one.
 */
window.PHOTOS = [
  "assets/photos/01.bin", "assets/photos/02.bin", "assets/photos/03.bin", "assets/photos/04.bin", "assets/photos/05.bin", "assets/photos/06.bin",   // frames 1-6
  "assets/photos/07.bin", "assets/photos/08.bin", "assets/photos/09.bin", "assets/photos/10.bin", "assets/photos/11.bin", "assets/photos/12.bin",   // frames 7-12
  "assets/photos/13.bin", "assets/photos/14.bin", "assets/photos/15.bin", "assets/photos/16.bin", "assets/photos/17.bin", "assets/photos/18.bin",   // frames 13-18
  "assets/photos/19.bin", "assets/photos/20.bin", "assets/photos/21.bin", "assets/photos/22.bin", "assets/photos/23.bin", "assets/photos/24.bin",   // frames 19-24
  "", "", "", "", "", "",   // frames 25-30
];
