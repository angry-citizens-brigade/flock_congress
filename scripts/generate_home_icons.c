/* macOS: clang scripts/generate_home_icons.c -framework ImageIO -framework
   CoreGraphics -framework CoreFoundation -o /tmp/flock-icons && /tmp/flock-icons
   Run from the repository root. CI uses the checked-in PNGs. */
#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <stdio.h>
#include <string.h>

static CFURLRef file_url(const char *path) {
    return CFURLCreateFromFileSystemRepresentation(NULL, (const UInt8 *)path, strlen(path), false);
}

int main(void) {
    CFURLRef path = file_url("watch/flock-congress-acb-sticker.png");
    CGImageSourceRef source = CGImageSourceCreateWithURL(path, NULL);
    if (!source) return 1;
    CGImageRef art = CGImageSourceCreateImageAtIndex(source, 0, NULL);
    if (!art) return 1;
    const struct { const char *file; size_t px; double fraction; } icons[] = {
        {"watch/apple-touch-icon.png", 180, .87},
        {"watch/home-icon-192.png", 192, .87},
        {"watch/home-icon-512.png", 512, .87},
        {"watch/home-icon-maskable.png", 512, .66}
    };
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    for (size_t i = 0; i < sizeof icons / sizeof *icons; ++i) {
        size_t size = icons[i].px;
        CGContextRef context = CGBitmapContextCreate(NULL, size, size, 8, 0, space, kCGImageAlphaNoneSkipLast);
        if (!context) return 1;
        CGContextSetRGBFillColor(context, 1, 254.0 / 255, 249.0 / 255, 1);
        CGContextFillRect(context, CGRectMake(0, 0, size, size));
        CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
        /* Keep the complete maskable artwork within the central safe circle. */
        double width = size * icons[i].fraction;
        double height = width * CGImageGetHeight(art) / CGImageGetWidth(art);
        CGContextDrawImage(context, CGRectMake((size - width) / 2, (size - height) / 2, width, height), art);
        CFURLRef target = file_url(icons[i].file);
        CGImageDestinationRef png = CGImageDestinationCreateWithURL(target, CFSTR("public.png"), 1, NULL);
        CGImageRef rendered = CGBitmapContextCreateImage(context);
        if (!png || !rendered) return 1;
        CGImageDestinationAddImage(png, rendered, NULL);
        if (!CGImageDestinationFinalize(png)) { fprintf(stderr, "Could not write %s\n", icons[i].file); return 1; }
        CGImageRelease(rendered);
        CFRelease(png);
        CFRelease(target);
        CGContextRelease(context);
    }
    CGColorSpaceRelease(space);
    CGImageRelease(art);
    CFRelease(source);
    CFRelease(path);
    return 0;
}
