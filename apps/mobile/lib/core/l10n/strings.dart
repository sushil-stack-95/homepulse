class AppStrings {
  final String lang;
  const AppStrings(this.lang);

  bool get isHi => lang == 'hi';

  String get appTitle => 'HomePulse';
  String get tagline => isHi ? 'जासूसी नहीं, परिवार की देखभाल' : 'Family care, never spying';
  String get sosHold => isHi ? 'मदद के लिए 2 सेकंड दबाएँ' : 'HOLD 2s FOR SOS';
  String get imSafe => isHi ? 'मैं सुरक्षित हूँ' : "I'm Safe";
  String get callFamily => isHi ? 'परिवार को कॉल करें' : 'Call Family';
  String get emergencyDisclaimer => isHi
      ? 'यह ऐप 112 / 911 / 999 आपातकालीन सेवाओं का विकल्प नहीं है।'
      : 'HomePulse does not replace 112 / 911 / 999 emergency services.';
  String get medicalDisclaimer => isHi
      ? 'दवाई रिमाइंडर चिकित्सीय सलाह नहीं हैं।'
      : 'Medicine reminders are not medical advice.';
  String get pauseTitle => isHi ? 'लोकेशन शेयरिंग स्थिति' : 'Location Sharing Status';
  String get pingLocation => isHi ? 'लोकेशन देखें' : 'Get Live Location';
  String get whoViewedMe => isHi ? 'मेरी लोकेशन किसने देखी' : 'Who Viewed My Location';

  // Exact Play Store Prominent Disclosure copy for ACCESS_BACKGROUND_LOCATION
  String get prominentLocationDisclosure => isHi
      ? 'HomePulse आपकी लोकेशन केवल तभी एकत्र करता है जब आप सुरक्षित ज़ोन अलर्ट, परिवार के पिंग, वॉक विद मी, या SOS का उपयोग करते हैं — ऐप बंद होने पर भी। हम आपका डेटा कभी नहीं बेचते।'
      : 'HomePulse collects location data to enable Safe Zone alerts, on-demand family check-in pings, Walk With Me trips, and Emergency SOS even when the app is closed or not in use. Your data is never sold and there are no ads.';
}
