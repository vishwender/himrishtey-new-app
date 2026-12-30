package com.himrishtey.newapp

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.view.animation.DecelerateInterpolator
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManager
import com.facebook.react.views.scroll.ReactScrollView
import com.facebook.react.views.scroll.ReactScrollViewHelper

/**
 * Smooths how a `pagingEnabled` list glides to the next page. React Native
 * always starts that glide from a standstill (a 250 ms ease in and out), so
 * when the finger lifts the page nearly stops and then speeds up again. For
 * the list given to `apply` it starts at speed and only slows down.
 *
 * It changes React Native's own animator (ReactScrollView.getFlingAnimator),
 * so check it after upgrading React Native.
 */
class PagingGlideModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {

  override fun getName() = "PagingGlide"

  /** `tag`: the native scroll view's. Does nothing for any other view. */
  @ReactMethod
  fun apply(tag: Double) {
    UiThreadUtil.runOnUiThread {
      val view =
        runCatching {
          UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag.toInt())
            ?.resolveView(tag.toInt())
        }.getOrNull()
      if (view is ReactScrollView) {
        soften(view)
      }
    }
  }

  private fun soften(view: ReactScrollView) {
    val animator = view.getFlingAnimator()
    if (animator.listeners?.any { it is Glide } == true) {
      return
    }
    // React Native adds its own listener, which keeps the scroll position in
    // step, only while the animator has none: let it do so before adding ours.
    if (animator.listeners.isNullOrEmpty()) {
      ReactScrollViewHelper.registerFlingAnimator(view)
    }
    animator.interpolator = DecelerateInterpolator()
    animator.addListener(Glide)
  }

  /** React Native sets 250 ms before every start, so the time is set after it. */
  private object Glide : AnimatorListenerAdapter() {
    override fun onAnimationStart(animation: Animator) {
      (animation as? ValueAnimator)?.duration = GLIDE_MS
    }
  }

  private companion object {
    const val GLIDE_MS = 400L
  }
}

class PagingGlidePackage : ReactPackage {
  @Deprecated("Deprecated in ReactPackage")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(PagingGlideModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
