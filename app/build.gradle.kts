plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "io.github.fattoni.padelpuntopanel"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.fattoni.padelpuntopanel"
        minSdk = 26
        targetSdk = 35
        versionCode = 6
        versionName = "1.1.2"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // The tests read the status texts (res/values/strings.xml).
    testOptions.unitTests.isIncludeAndroidResources = true
}

// Only for the tests, nothing of it gets into the app.
dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}
