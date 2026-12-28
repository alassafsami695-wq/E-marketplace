<?php

namespace Database\Seeders\Concerns;

trait SeedsImages
{
    /**
     * يحل مسار صورة: يعيد أول صورة raster حقيقية موجودة (حجمها معقول)، وإلا يُنشئ placeholder PNG.
     * يتجاهل الملفات التالفة/الصغيرة (< 1KB) وأي SVG مولّد سابقاً (Flutter Image.network لا يعرض SVG).
     */
    protected function resolveImage(string $prefix, string $label, string $hex = '#6d1f2c', string $folder = 'products', int $width = 900, int $height = 1200): string
    {
        $dir = storage_path("app/public/{$folder}");
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        foreach (['png', 'jpg', 'jpeg', 'webp'] as $ext) {
            $path = "{$dir}/{$prefix}.{$ext}";
            if (is_file($path) && filesize($path) > 1024) {
                return "{$folder}/{$prefix}.{$ext}";
            }
        }

        foreach (['png', 'jpg', 'jpeg', 'webp', 'svg'] as $ext) {
            $path = "{$dir}/{$prefix}.{$ext}";
            if (is_file($path)) {
                @unlink($path);
            }
        }

        $pngPath = "{$dir}/{$prefix}.png";
        $this->writePlaceholderPng($pngPath, $label, $hex, $width, $height);
        return "{$folder}/{$prefix}.png";
    }

    protected function writePlaceholderPng(string $path, string $label, string $hex, int $width, int $height): void
    {
        $img = imagecreatetruecolor($width, $height);
        imagealphablending($img, true);

        $bg1 = $this->hexToRgb('#FAF6F0');
        $bg2 = $this->hexToRgb('#F1E7DA');
        $accent = $this->hexToRgb($hex);

        for ($y = 0; $y < $height; $y++) {
            $t = $y / max(1, $height - 1);
            $r = (int) round($bg1[0] + ($bg2[0] - $bg1[0]) * $t);
            $g = (int) round($bg1[1] + ($bg2[1] - $bg1[1]) * $t);
            $b = (int) round($bg1[2] + ($bg2[2] - $bg1[2]) * $t);
            $color = imagecolorallocate($img, $r, $g, $b);
            imageline($img, 0, $y, $width, $y, $color);
        }

        $overlay = imagecolorallocatealpha($img, $accent[0], $accent[1], $accent[2], 100);
        imagefilledrectangle($img, 0, (int) ($height * 0.65), $width, $height, $overlay);

        $accentLine = imagecolorallocatealpha($img, $accent[0], $accent[1], $accent[2], 70);
        $accentSoft = imagecolorallocatealpha($img, $accent[0], $accent[1], $accent[2], 95);
        $cx = (int) round($width / 2);
        $cy = (int) round($height * 0.42);
        $r1 = (int) round(min($width, $height) * 0.28);
        $r2 = (int) round($r1 * 0.76);
        imagesetthickness($img, 2);
        imageellipse($img, $cx, $cy, $r1 * 2, $r1 * 2, $accentLine);
        imageellipse($img, $cx, $cy, $r2 * 2, $r2 * 2, $accentSoft);

        $textColor = imagecolorallocate($img, 31, 29, 26);
        $muted = imagecolorallocate($img, 107, 98, 90);
        $this->drawCenteredText($img, 5, $label, $cx, $cy - 10, $textColor);
        $this->drawCenteredText($img, 4, 'FASHION SOUK', $cx, $height - 130, $muted);

        $lineHalf = 90;
        imagesetthickness($img, 3);
        imageline($img, $cx - $lineHalf, $height - 95, $cx + $lineHalf, $height - 95, $accentLine);

        imagepng($img, $path, 6);
        imagedestroy($img);
    }

    protected function drawCenteredText($img, int $font, string $text, int $cx, int $y, int $color): void
    {
        $fontWidth = imagefontwidth($font);
        $textWidth = strlen($text) * $fontWidth;
        $x = (int) round($cx - ($textWidth / 2));
        imagestring($img, $font, $x, $y, $text, $color);
    }

    /** @return array{0:int,1:int,2:int} */
    protected function hexToRgb(string $hex): array
    {
        $hex = ltrim($hex, '#');
        if (strlen($hex) === 3) {
            $hex = $hex[0].$hex[0].$hex[1].$hex[1].$hex[2].$hex[2];
        }
        return [hexdec(substr($hex, 0, 2)), hexdec(substr($hex, 2, 2)), hexdec(substr($hex, 4, 2))];
    }
}
