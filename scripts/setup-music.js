const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BGM_LIBRARY = [
    { filename: 'epic_01.mp3' },
    { filename: 'epic_02.mp3' },
    { filename: 'sad_01.mp3' },
    { filename: 'sad_02.mp3' },
    { filename: 'suspense_01.mp3' },
    { filename: 'daily_01.mp3' },
    { filename: 'calm_01.mp3' },
    // SFX
    { filename: 'sfx_boom.mp3', duration: 2, freq: 100 },
    { filename: 'sfx_hit.mp3', duration: 0.5, freq: 800 },
    { filename: 'sfx_rain.mp3', duration: 5, freq: 1200 },
    { filename: 'sfx_wind.mp3', duration: 5, freq: 200 },
    { filename: 'sfx_footsteps.mp3', duration: 1, freq: 500 },
];

const PUBLIC_MUSIC_DIR = path.join(__dirname, '../public/music');

if (!fs.existsSync(PUBLIC_MUSIC_DIR)) {
    fs.mkdirSync(PUBLIC_MUSIC_DIR, { recursive: true });
    console.log(`Created directory: ${PUBLIC_MUSIC_DIR}`);
}

console.log('Generating dummy music/SFX files...');

BGM_LIBRARY.forEach(track => {
    const filePath = path.join(PUBLIC_MUSIC_DIR, track.filename);
    if (!fs.existsSync(filePath)) {
        console.log(`Generating ${track.filename}...`);
        try {
            // Generate simple tone
            // Use track specific duration/freq if available, else default
            const duration = track.duration || 10;
            const freq = track.freq || 440;
            execSync(`ffmpeg -f lavfi -i "sine=frequency=${freq}:duration=${duration}" -c:a libmp3lame -q:a 4 "${filePath}"`, { stdio: 'ignore' });
            console.log(`✅ Created ${track.filename}`);
        } catch (error) {
            console.error(`❌ Failed to create ${track.filename}:`, error.message);
        }
    } else {
        console.log(`⏭️  Skipped ${track.filename} (exists)`);
    }
});

console.log('Music setup complete.');
