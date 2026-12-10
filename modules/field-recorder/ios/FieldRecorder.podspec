Pod::Spec.new do |s|
  s.name           = 'FieldRecorder'
  s.version        = '1.0.0'
  s.summary        = 'Records a received WebRTC video track to WebM'
  s.description    = 'Encodes the tablet screen (VP8) and the viewer microphone (Opus) into a growing WebM file.'
  s.author         = ''
  s.homepage       = 'https://quiptechfield.com.au'
  s.platforms      = {
    :ios => '16.4',
    :tvos => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'React-Core'
  s.dependency 'JitsiWebRTC', '~> 155.0.0'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
