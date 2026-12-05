# MZActive for iPhone

The first SwiftUI build includes a live coach and pacer directory, native public profiles, and a native Isak conversation using the existing production API. Booking opens the existing MZActive booking page. English and Modern Standard Arabic are built in.

## Run on a Mac

Install Xcode and XcodeGen. From this directory, run `xcodegen generate`, then open `MZActive.xcodeproj`. Choose an iPhone simulator and run the MZActive scheme. To install on a device, select your signing team in Xcode. The initial bundle identifier is `com.mzactive.app` and is subject to availability in the signing account.

## Pull request checks

The iOS simulator workflow generates the Xcode project and builds an unsigned
Debug app targeting the generic iOS simulator. It does not start a simulator,
install on a device, sign a build, or upload to TestFlight.

## Release work still required

Build and test on Xcode and a physical iPhone. Add the approved app icon, App Store metadata and screenshots, and decide which account and booking workflows should run natively. Validate privacy disclosures for live chat and any account features before adding them. Configure App Store Connect and TestFlight through the owner's Apple Developer membership.
