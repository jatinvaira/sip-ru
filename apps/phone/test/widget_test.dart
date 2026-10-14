import 'package:family_sip_phone/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('app boots', (tester) async {
    await tester.pumpWidget(const FamilySipApp());
    await tester.pump();
    // Either restoring a stored account (spinner) or showing login —
    // both are valid first frames; the old test wrongly assumed login
    // is rendered synchronously.
    expect(find.byType(MaterialApp), findsOneWidget);
    expect(
      find.byType(CircularProgressIndicator).evaluate().isNotEmpty ||
          find.text('Family SIP').evaluate().isNotEmpty,
      isTrue,
    );
  });
}
