#import <AppKit/AppKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    @autoreleasepool {
        NSArray<NSString *> *args = NSProcessInfo.processInfo.arguments;
        if (args.count == 2 && [args[1] isEqualToString:@"--check"]) {
            if (![NSWorkspace instancesRespondToSelector:@selector(setDefaultApplicationAtURL:toOpenContentType:completionHandler:)] ||
                ![NSWorkspace instancesRespondToSelector:@selector(URLForApplicationToOpenContentType:)]) return 3;
            puts("ready");
            return 0;
        }
        if (args.count != 3 || ![args[1] isEqualToString:@"--set"]) return 2;
        NSString *identifier = @{
            @"markdown": @"net.daringfireball.markdown",
            @"mindmap": @"io.github.akinarit.md.mindmap"
        }[args[2]];
        if (!identifier) return 2;

        // Only the enclosing MD.app can be selected, never a path from the renderer.
        NSURL *helper = [NSURL fileURLWithPath:args.firstObject].URLByResolvingSymlinksInPath;
        NSURL *appURL = helper.URLByDeletingLastPathComponent.URLByDeletingLastPathComponent.URLByDeletingLastPathComponent;
        if (![[NSBundle bundleWithURL:appURL].bundleIdentifier isEqualToString:@"io.github.akinarit.md"]) return 3;
        UTType *type = [UTType typeWithIdentifier:identifier];
        if (!type) return 3;

        NSApplication *application = NSApplication.sharedApplication;
        [application setActivationPolicy:NSApplicationActivationPolicyAccessory];
        NSWorkspace *workspace = NSWorkspace.sharedWorkspace;
        [workspace setDefaultApplicationAtURL:appURL toOpenContentType:type completionHandler:^(NSError *error) {
            dispatch_async(dispatch_get_main_queue(), ^{
                if (error) exit(1);
                NSURL *selected = [workspace URLForApplicationToOpenContentType:type];
                if (![selected.URLByResolvingSymlinksInPath.path isEqualToString:appURL.path]) exit(1);
                puts("confirmed");
                exit(0);
            });
        }];
        [application run];
    }
    return 1;
}
