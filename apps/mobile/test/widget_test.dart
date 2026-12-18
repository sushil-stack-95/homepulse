import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:homepulse_mobile/main.dart';
import 'package:homepulse_mobile/core/l10n/strings.dart';
import 'package:homepulse_mobile/features/senior_mode/senior_home_screen.dart';

void main() {
  testWidgets('HomePulse LoginScreen renders ad-free branding & EN/HI toggle', (tester) async {
    await tester.pumpWidget(const HomePulseApp());

    expect(find.text('HomePulse'), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);
    expect(find.text('Continue with Apple'), findsOneWidget);

    await tester.tap(find.text('हिन्दी'));
    await tester.pumpAndSettle();
    expect(find.text('जासूसी नहीं, परिवार की देखभाल'), findsOneWidget);
  });

  testWidgets('SeniorHomeScreen renders 3 oversized safety actions', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: SeniorHomeScreen(
          strings: const AppStrings('en'),
          onTriggerSos: () async {},
          onMarkSafe: () async {},
        ),
      ),
    );

    expect(find.text('Call Family'), findsOneWidget);
    expect(find.text("I'm Safe"), findsOneWidget);
    expect(find.text('HOLD 2s FOR SOS'), findsOneWidget);
  });
}
